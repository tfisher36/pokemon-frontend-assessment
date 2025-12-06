from flask import Flask, jsonify, request
from flask_cors import CORS
import requests
import traceback
from datetime import datetime
from xgboost_model import predictor
from model_retraining import ModelRetrainingPipeline
import json
import os

app = Flask(__name__)
CORS(app)  # Enable CORS for React frontend

# Initialize retraining pipeline
retraining_pipeline = ModelRetrainingPipeline()

# Cache for team stats (to avoid repeated API calls)
basketball_cache = {}
football_cache = {}
espn_teams_cache = {}  # Cache ESPN team IDs

# Team databases - loaded at startup
basketball_teams_db = {}  # { normalized_name: {id, displayName, location, etc} }
football_teams_db = {}

# ESPN API URLs
ESPN_NCAAB_TEAMS_URL = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams"
ESPN_NCAAF_TEAMS_URL = "https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams"

# File paths for team databases
BASKETBALL_TEAMS_FILE = os.path.join(os.path.dirname(__file__), 'basketball_teams.json')
FOOTBALL_TEAMS_FILE = os.path.join(os.path.dirname(__file__), 'football_teams.json')

# File paths for team databases
BASKETBALL_TEAMS_FILE = os.path.join(os.path.dirname(__file__), 'basketball_teams.json')
FOOTBALL_TEAMS_FILE = os.path.join(os.path.dirname(__file__), 'football_teams.json')

def load_teams_database(sport='basketball'):
    """Load teams from file or fetch from ESPN API"""
    global basketball_teams_db, football_teams_db
    
    file_path = BASKETBALL_TEAMS_FILE if sport == 'basketball' else FOOTBALL_TEAMS_FILE
    db = basketball_teams_db if sport == 'basketball' else football_teams_db
    
    # Try loading from file first
    if os.path.exists(file_path):
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                teams_data = json.load(f)
                if sport == 'basketball':
                    basketball_teams_db = teams_data
                else:
                    football_teams_db = teams_data
                unique_count = len(set(team['id'] for team in teams_data.values()))
                print(f"✓ Loaded {len(teams_data)} {sport} team name mappings ({unique_count} unique teams) from cache file")
                return
        except Exception as e:
            print(f"⚠ Error loading {sport} teams from file: {e}")
    
    # Fetch from ESPN API - Use teams endpoint AND scoreboard to get more teams
    print(f"Fetching {sport} teams from ESPN API...")
    teams_dict = {}
    
    try:
        # Strategy 1: Fetch from teams list API
        url = ESPN_NCAAB_TEAMS_URL if sport == 'basketball' else ESPN_NCAAF_TEAMS_URL
        
        all_teams = []
        limit = 200
        offset = 0
        max_teams = 500  # Reasonable limit for teams API
        
        print(f"  Fetching from teams API...")
        while len(all_teams) < max_teams:
            paginated_url = f"{url}?limit={limit}&offset={offset}"
            
            try:
                response = requests.get(paginated_url, timeout=30)
                
                if not response.ok:
                    break
                
                data = response.json()
                teams = data.get('sports', [{}])[0].get('leagues', [{}])[0].get('teams', [])
                
                if not teams:
                    break
                
                all_teams.extend(teams)
                
                if len(teams) < limit:
                    break
                
                offset += limit
            
            except Exception as e:
                print(f"    ⚠ Error at offset {offset}: {e}")
                break
        
        print(f"    Got {len(all_teams)} teams from teams API")
        
        # Strategy 2: Also fetch teams from recent scoreboards (last 30 days of games)
        print(f"  Fetching teams from recent games...")
        from datetime import datetime, timedelta
        scoreboard_url = f"https://site.api.espn.com/apis/site/v2/sports/{'basketball/mens-college-basketball' if sport == 'basketball' else 'football/college-football'}/scoreboard"
        
        # Check last 30 days of games
        for days_back in range(0, 30, 3):  # Every 3 days
            check_date = datetime.now() - timedelta(days=days_back)
            date_str = check_date.strftime('%Y%m%d')
            
            try:
                response = requests.get(f"{scoreboard_url}?dates={date_str}&limit=300", timeout=10)
                if response.ok:
                    games_data = response.json()
                    events = games_data.get('events', [])
                    
                    for event in events:
                        for competition in event.get('competitions', []):
                            for competitor in competition.get('competitors', []):
                                team = competitor.get('team', {})
                                if team.get('id'):
                                    # Add this team to our list
                                    team_info = {
                                        'team': team
                                    }
                                    all_teams.append(team_info)
            except:
                pass
        
        print(f"    Total teams collected: {len(all_teams)}")
        
        # Process all teams into the dictionary
        for team_data in all_teams:
            team = team_data.get('team', {})
            team_id = team.get('id')
            display_name = team.get('displayName', '')
            location = team.get('location', '')
            name = team.get('name', '')
            abbreviation = team.get('abbreviation', '')
            short_display = team.get('shortDisplayName', '')
            
            # Store team info
            team_info = {
                'id': team_id,
                'displayName': display_name,
                'location': location,
                'name': name,
                'abbreviation': abbreviation,
                'shortDisplayName': short_display,
            }
            
            # Create multiple normalized keys for better matching
            normalized_keys = [
                normalize_team_name(display_name),
                normalize_team_name(location),
                normalize_team_name(name),
                normalize_team_name(short_display),
                abbreviation.lower(),
            ]
            
            # Also add without "state" normalization for exact matches
            normalized_keys.extend([
                display_name.lower().strip(),
                location.lower().strip(),
                name.lower().strip(),
            ])
            
            for key in normalized_keys:
                if key and key not in teams_dict:
                    teams_dict[key] = team_info
        
        # Save to appropriate database
        if sport == 'basketball':
            basketball_teams_db = teams_dict
        else:
            football_teams_db = teams_dict
        
        # Save to file for faster startup next time
        try:
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump(teams_dict, f, indent=2)
            unique_count = len(set(team['id'] for team in teams_dict.values()))
            print(f"✓ Saved {len(teams_dict)} {sport} team name mappings ({unique_count} unique teams) to {file_path}")
        except Exception as e:
            print(f"⚠ Could not save {sport} teams to file: {e}")
        
        print(f"✓ Loaded {len(all_teams)} {sport} teams (with {len(teams_dict)} name variations)")
        
    except Exception as e:
        print(f"✗ Error fetching {sport} teams from ESPN: {e}")
        traceback.print_exc()

def normalize_team_name(name):
    """Normalize team names for better matching"""
    if not name:
        return ""
    name = name.strip()
    # Common replacements for matching
    replacements = {
        'State': 'St',
        'St.': 'St',
        'University': '',
        'The ': '',
        '&': 'and',
    }
    normalized = name
    for old, new in replacements.items():
        normalized = normalized.replace(old, new)
    return normalized.strip().lower()

def find_espn_team_id(team_name, sport='basketball'):
    """Find ESPN team ID by name using pre-loaded database"""
    db = basketball_teams_db if sport == 'basketball' else football_teams_db
    
    if not db:
        # Database not loaded, try loading it
        load_teams_database(sport)
        db = basketball_teams_db if sport == 'basketball' else football_teams_db
    
    if not db:
        print(f"✗ No team database available for {sport}")
        return None
    
    # Try exact normalized match first
    normalized = normalize_team_name(team_name)
    if normalized in db:
        team_info = db[normalized]
        print(f"✓ Exact match: '{team_name}' → {team_info['displayName']} (ID: {team_info['id']})")
        return team_info['id']
    
    # Try without normalization
    if team_name.lower().strip() in db:
        team_info = db[team_name.lower().strip()]
        print(f"✓ Direct match: '{team_name}' → {team_info['displayName']} (ID: {team_info['id']})")
        return team_info['id']
    
    # Fuzzy match - check if key words are in any team name
    search_words = [w.lower() for w in team_name.split() if len(w) > 3]
    
    if search_words:
        for key, team_info in db.items():
            if all(word in key for word in search_words):
                print(f"✓ Fuzzy match: '{team_name}' → {team_info['displayName']} (ID: {team_info['id']})")
                return team_info['id']
    
    print(f"✗ No match found for: {team_name}")
    print(f"   Searched: {normalized}, {team_name.lower().strip()}")
    print(f"   Sample teams: {list(db.keys())[:5]}")
    return None

@app.route('/api/basketball/team-stats/<team_name>', methods=['GET'])
def get_basketball_team_stats(team_name):
    """Fetch real-time NCAA basketball team statistics from ESPN"""
    try:
        # Check cache first
        if team_name in basketball_cache:
            print(f"✓ Cache hit for {team_name}")
            return jsonify(basketball_cache[team_name])
        
        print(f"\n🏀 Searching for basketball team: {team_name}")
        
        # Find ESPN team ID
        team_id = find_espn_team_id(team_name, sport='basketball')
        
        if not team_id:
            print(f"✗ Could not find ESPN team ID for: {team_name}")
            return jsonify({
                'team': team_name,
                'avgPoints': 75.0,
                'avgPointsAllowed': 73.0,
                'last5Record': '3-2',
                'offensiveRank': 50,
                'defensiveRank': 50,
                'found': False,
                'error': 'Team not found'
            })
        
        # Fetch team details from ESPN
        team_url = f"https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/{team_id}"
        response = requests.get(team_url, timeout=10)
        
        if not response.ok:
            raise Exception(f"ESPN API failed: {response.status_code}")
        
        team_data = response.json()
        team_info = team_data.get('team', {})
        
        # Extract record
        record = team_info.get('record', {}).get('items', [{}])[0]
        wins = int(record.get('stats', [{}])[0].get('value', 0))
        losses = int(record.get('stats', [{}])[1].get('value', 0))
        
        # Fetch team statistics
        stats_url = f"https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/{team_id}/statistics"
        stats_response = requests.get(stats_url, timeout=10)
        
        avg_points = 75.0
        avg_points_allowed = 73.0
        offensive_rank = 50
        defensive_rank = 50
        
        if stats_response.ok:
            stats_data = stats_response.json()
            splits = stats_data.get('splits', {}).get('categories', [])
            
            # Parse offensive stats
            for category in splits:
                if category.get('name') == 'offensive':
                    for stat in category.get('stats', []):
                        if stat.get('name') == 'avgPointsPerGame':
                            avg_points = float(stat.get('value', 75.0))
                        elif stat.get('name') == 'avgPointsPerGameRank':
                            offensive_rank = int(stat.get('value', 50))
                
                # Parse defensive stats
                elif category.get('name') == 'defensive':
                    for stat in category.get('stats', []):
                        if stat.get('name') == 'avgPointsAgainstPerGame':
                            avg_points_allowed = float(stat.get('value', 73.0))
                        elif stat.get('name') == 'avgPointsAgainstPerGameRank':
                            defensive_rank = int(stat.get('value', 50))
        
        # Calculate last 5 record from recent games
        last_5_record = "3-2"  # Default
        last_5_games = []
        
        try:
            # Fetch schedule to get last 5 games
            schedule_url = f"https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/{team_id}/schedule"
            schedule_response = requests.get(schedule_url, timeout=10)
            
            if schedule_response.ok:
                schedule_data = schedule_response.json()
                events = schedule_data.get('events', [])
                
                # Get completed games only
                completed_games = [e for e in events if e.get('competitions', [{}])[0].get('status', {}).get('type', {}).get('completed', False)]
                
                # Get last 5 completed games
                recent_games = completed_games[-5:] if len(completed_games) >= 5 else completed_games
                
                wins_last_5 = 0
                losses_last_5 = 0
                
                for event in recent_games:
                    competition = event.get('competitions', [{}])[0]
                    competitors = competition.get('competitors', [])
                    
                    # Find our team and opponent
                    our_team = None
                    opponent = None
                    
                    for comp in competitors:
                        if comp.get('id') == str(team_id):
                            our_team = comp
                        else:
                            opponent = comp
                    
                    if our_team and opponent:
                        our_score = int(our_team.get('score', 0))
                        opp_score = int(opponent.get('score', 0))
                        won = our_score > opp_score
                        
                        if won:
                            wins_last_5 += 1
                        else:
                            losses_last_5 += 1
                        
                        last_5_games.append({
                            'opponent': opponent.get('team', {}).get('shortDisplayName', 'Unknown'),
                            'points': our_score,
                            'pointsAllowed': opp_score,
                            'result': 'W' if won else 'L'
                        })
                
                if wins_last_5 + losses_last_5 > 0:
                    last_5_record = f"{wins_last_5}-{losses_last_5}"
        
        except Exception as e:
            print(f"Could not fetch schedule: {e}")
        
        stats = {
            'team': team_name,
            'avgPoints': avg_points,
            'avgPointsAllowed': avg_points_allowed,
            'last5Record': last_5_record,
            'offensiveRank': offensive_rank,
            'defensiveRank': defensive_rank,
            'found': True,
            'fullName': team_info.get('displayName', team_name),
            'wins': wins,
            'losses': losses,
            'last5Games': last_5_games if last_5_games else None,
        }
        
        # Cache the result
        basketball_cache[team_name] = stats
        
        print(f"✓ ESPN basketball stats for {team_name}: {avg_points:.1f} ppg, {wins}-{losses} record")
        
        return jsonify(stats)
    
    except Exception as e:
        print(f"Error fetching basketball stats for {team_name}: {e}")
        traceback.print_exc()
        # Return default stats on error
        return jsonify({
            'team': team_name,
            'avgPoints': 75.0,
            'avgPointsAllowed': 73.0,
            'last5Record': '3-2',
            'offensiveRank': 50,
            'defensiveRank': 50,
            'found': False,
            'error': str(e)
        })

@app.route('/api/football/team-stats/<team_name>', methods=['GET'])
def get_football_team_stats(team_name):
    """Fetch real-time NCAA football team statistics from ESPN"""
    try:
        # Check cache first
        if team_name in football_cache:
            print(f"✓ Cache hit for {team_name}")
            return jsonify(football_cache[team_name])
        
        print(f"\n🏈 Searching for football team: {team_name}")
        
        # Find ESPN team ID
        team_id = find_espn_team_id(team_name, sport='football')
        
        if not team_id:
            print(f"✗ Could not find ESPN team ID for: {team_name}")
            return jsonify({
                'team': team_name,
                'avgPoints': 28.0,
                'avgPointsAllowed': 24.0,
                'last5Record': '3-2',
                'offensiveRank': 50,
                'defensiveRank': 50,
                'rushingYardsPerGame': 150.0,
                'passingYardsPerGame': 250.0,
                'found': False,
                'error': 'Team not found'
            })
        
        # Fetch team details from ESPN
        team_url = f"https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/{team_id}"
        response = requests.get(team_url, timeout=10)
        
        if not response.ok:
            raise Exception(f"ESPN API failed: {response.status_code}")
        
        team_data = response.json()
        team_info = team_data.get('team', {})
        
        # Extract record
        record = team_info.get('record', {}).get('items', [{}])[0]
        wins = int(record.get('stats', [{}])[0].get('value', 0))
        losses = int(record.get('stats', [{}])[1].get('value', 0))
        
        # Fetch team statistics
        stats_url = f"https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/{team_id}/statistics"
        stats_response = requests.get(stats_url, timeout=10)
        
        avg_points = 28.0
        avg_points_allowed = 24.0
        rushing_yards = 150.0
        passing_yards = 250.0
        offensive_rank = 50
        defensive_rank = 50
        
        # Initialize additional football-specific stats
        third_down_pct = 40.0
        fourth_down_pct = 50.0
        red_zone_pct = 75.0
        sacks = 2.5
        turnovers = 1.5
        total_yards = 400.0
        time_of_possession = 1800  # 30 minutes in seconds
        
        if stats_response.ok:
            stats_data = stats_response.json()
            
            # Parse from new API structure (results.stats.categories)
            results = stats_data.get('results', {})
            main_stats = results.get('stats', {})
            categories = main_stats.get('categories', [])
            
            # Parse each category
            for category in categories:
                cat_name = category.get('name', '')
                stats_list = category.get('stats', [])
                
                # Scoring stats
                if cat_name == 'scoring':
                    for stat in stats_list:
                        if stat.get('name') == 'totalPointsPerGame':
                            avg_points = float(stat.get('perGameValue', 28.0))
                
                # Miscellaneous stats (conversions, penalties, possession)
                elif cat_name == 'miscellaneous':
                    for stat in stats_list:
                        if stat.get('name') == 'thirdDownConvPct':
                            third_down_pct = float(stat.get('value', 40.0))
                        elif stat.get('name') == 'fourthDownConvPct':
                            fourth_down_pct = float(stat.get('value', 50.0))
                        elif stat.get('name') == 'redzoneScoringPct':
                            red_zone_pct = float(stat.get('value', 75.0))
                        elif stat.get('name') == 'possessionTimeSeconds':
                            time_of_possession = float(stat.get('perGameValue', 1800))
                        elif stat.get('name') == 'totalTakeaways':
                            turnovers = float(stat.get('perGameValue', 1.5))
                
                # Defensive stats
                elif cat_name == 'defensive':
                    for stat in stats_list:
                        if stat.get('name') == 'sacks':
                            sacks = float(stat.get('perGameValue', 2.5))
            
            # Also try old API structure for compatibility
            splits = stats_data.get('splits', {}).get('categories', [])
            
            for category in splits:
                if category.get('name') == 'offensive':
                    for stat in category.get('stats', []):
                        if stat.get('name') == 'avgPointsPerGame':
                            avg_points = float(stat.get('value', 28.0))
                        elif stat.get('name') == 'avgPointsPerGameRank':
                            offensive_rank = int(stat.get('value', 50))
                        elif stat.get('name') == 'rushingYardsPerGame':
                            rushing_yards = float(stat.get('value', 150.0))
                        elif stat.get('name') == 'netPassingYardsPerGame':
                            passing_yards = float(stat.get('value', 250.0))
                        elif stat.get('name') == 'totalYards':
                            total_yards = float(stat.get('value', 400.0))
                
                elif category.get('name') == 'defensive':
                    for stat in category.get('stats', []):
                        if stat.get('name') == 'avgPointsAgainstPerGame':
                            avg_points_allowed = float(stat.get('value', 24.0))
                        elif stat.get('name') == 'avgPointsAgainstPerGameRank':
                            defensive_rank = int(stat.get('value', 50))
        
        # Calculate last 5 record and detailed game stats from recent games
        last_5_record = "3-2"  # Default
        last_5_games = []
        
        # Stats calculated from last 5 games
        last5_avg_points = avg_points
        last5_avg_points_allowed = avg_points_allowed
        last5_avg_pass_yards = passing_yards
        last5_avg_pass_yards_allowed = 200.0
        last5_avg_rush_yards = rushing_yards
        last5_avg_rush_yards_allowed = 150.0
        last5_third_down_pct = third_down_pct
        last5_red_zone_pct = red_zone_pct
        
        try:
            # Fetch schedule to get last 5 games
            schedule_url = f"https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/{team_id}/schedule"
            schedule_response = requests.get(schedule_url, timeout=10)
            
            if schedule_response.ok:
                schedule_data = schedule_response.json()
                events = schedule_data.get('events', [])
                
                # Get completed games only
                completed_games = [e for e in events if e.get('competitions', [{}])[0].get('status', {}).get('type', {}).get('completed', False)]
                
                # Get last 5 completed games
                recent_games = completed_games[-5:] if len(completed_games) >= 5 else completed_games
                
                wins_last_5 = 0
                losses_last_5 = 0
                
                total_points = 0
                total_points_allowed = 0
                total_pass_yards = 0
                total_pass_yards_allowed = 0
                total_rush_yards = 0
                total_rush_yards_allowed = 0
                games_with_stats = 0
                
                for event in recent_games:
                    competition = event.get('competitions', [{}])[0]
                    competitors = competition.get('competitors', [])
                    
                    # Find our team and opponent
                    our_team = None
                    opponent = None
                    
                    for comp in competitors:
                        if comp.get('id') == str(team_id):
                            our_team = comp
                        else:
                            opponent = comp
                    
                    if our_team and opponent:
                        # Parse scores - handle both string and dict formats
                        try:
                            our_score_val = our_team.get('score')
                            print(f"DEBUG: our_score_val type={type(our_score_val)}, value={our_score_val}")
                            if isinstance(our_score_val, dict):
                                our_score = int(our_score_val.get('value', 0))
                            else:
                                our_score = int(our_score_val) if our_score_val else 0
                            print(f"DEBUG: our_score parsed={our_score}")
                        except (ValueError, TypeError) as e:
                            print(f"DEBUG: Error parsing our_score: {e}")
                            our_score = 0
                        
                        try:
                            opp_score_val = opponent.get('score')
                            print(f"DEBUG: opp_score_val type={type(opp_score_val)}, value={opp_score_val}")
                            if isinstance(opp_score_val, dict):
                                opp_score = int(opp_score_val.get('value', 0))
                            else:
                                opp_score = int(opp_score_val) if opp_score_val else 0
                            print(f"DEBUG: opp_score parsed={opp_score}")
                        except (ValueError, TypeError) as e:
                            print(f"DEBUG: Error parsing opp_score: {e}")
                            opp_score = 0
                        
                        won = our_score > opp_score
                        
                        if won:
                            wins_last_5 += 1
                        else:
                            losses_last_5 += 1
                        
                        # Accumulate stats for averages
                        total_points += our_score
                        total_points_allowed += opp_score
                        games_with_stats += 1
                        
                        # Try to get detailed stats from game
                        our_stats = our_team.get('statistics', [])
                        opp_stats = opponent.get('statistics', [])
                        
                        game_pass_yards = 0
                        game_rush_yards = 0
                        game_pass_yards_allowed = 0
                        game_rush_yards_allowed = 0
                        
                        for stat in our_stats:
                            if stat.get('name') == 'passingYards':
                                game_pass_yards = float(stat.get('displayValue', 0))
                            elif stat.get('name') == 'rushingYards':
                                game_rush_yards = float(stat.get('displayValue', 0))
                        
                        for stat in opp_stats:
                            if stat.get('name') == 'passingYards':
                                game_pass_yards_allowed = float(stat.get('displayValue', 0))
                            elif stat.get('name') == 'rushingYards':
                                game_rush_yards_allowed = float(stat.get('displayValue', 0))
                        
                        total_pass_yards += game_pass_yards
                        total_rush_yards += game_rush_yards
                        total_pass_yards_allowed += game_pass_yards_allowed
                        total_rush_yards_allowed += game_rush_yards_allowed
                        
                        last_5_games.append({
                            'opponent': opponent.get('team', {}).get('shortDisplayName', 'Unknown'),
                            'points': our_score,
                            'pointsAllowed': opp_score,
                            'passYards': game_pass_yards if game_pass_yards > 0 else None,
                            'rushYards': game_rush_yards if game_rush_yards > 0 else None,
                            'passYardsAllowed': game_pass_yards_allowed if game_pass_yards_allowed > 0 else None,
                            'rushYardsAllowed': game_rush_yards_allowed if game_rush_yards_allowed > 0 else None,
                            'result': 'W' if won else 'L'
                        })
                
                if wins_last_5 + losses_last_5 > 0:
                    last_5_record = f"{wins_last_5}-{losses_last_5}"
                
                # Calculate averages from last 5 games
                if games_with_stats > 0:
                    last5_avg_points = total_points / games_with_stats
                    last5_avg_points_allowed = total_points_allowed / games_with_stats
                    
                    if total_pass_yards > 0:
                        last5_avg_pass_yards = total_pass_yards / games_with_stats
                    if total_rush_yards > 0:
                        last5_avg_rush_yards = total_rush_yards / games_with_stats
                    if total_pass_yards_allowed > 0:
                        last5_avg_pass_yards_allowed = total_pass_yards_allowed / games_with_stats
                    if total_rush_yards_allowed > 0:
                        last5_avg_rush_yards_allowed = total_rush_yards_allowed / games_with_stats
        
        except Exception as e:
            print(f"Could not fetch schedule: {e}")
        
        stats = {
            'team': team_name,
            'avgPoints': avg_points,
            'avgPointsAllowed': avg_points_allowed,
            'last5Record': last_5_record,
            'offensiveRank': offensive_rank,
            'defensiveRank': defensive_rank,
            'rushingYardsPerGame': rushing_yards,
            'passingYardsPerGame': passing_yards,
            'thirdDownPct': third_down_pct,
            'fourthDownPct': fourth_down_pct,
            'redZonePct': red_zone_pct,
            'sacksPerGame': sacks,
            'turnoversPerGame': turnovers,
            'totalYardsPerGame': total_yards,
            'timeOfPossession': time_of_possession,
            # Last 5 games averages
            'last5AvgPoints': last5_avg_points,
            'last5AvgPointsAllowed': last5_avg_points_allowed,
            'last5AvgPassYards': last5_avg_pass_yards,
            'last5AvgPassYardsAllowed': last5_avg_pass_yards_allowed,
            'last5AvgRushYards': last5_avg_rush_yards,
            'last5AvgRushYardsAllowed': last5_avg_rush_yards_allowed,
            'last5ThirdDownPct': last5_third_down_pct,
            'last5RedZonePct': last5_red_zone_pct,
            'found': True,
            'fullName': team_info.get('displayName', team_name),
            'wins': wins,
            'losses': losses,
            'last5Games': last_5_games if last_5_games else None,
        }
        
        # Cache the result
        football_cache[team_name] = stats
        
        print(f"✓ ESPN football stats for {team_name}: {avg_points:.1f} ppg, {wins}-{losses} record")
        
        return jsonify(stats)
    
    except Exception as e:
        print(f"Error fetching football stats for {team_name}: {e}")
        traceback.print_exc()
        # Return default stats on error
        return jsonify({
            'team': team_name,
            'avgPoints': 28.0,
            'avgPointsAllowed': 24.0,
            'last5Record': '3-2',
            'offensiveRank': 50,
            'defensiveRank': 50,
            'rushingYardsPerGame': 150.0,
            'passingYardsPerGame': 250.0,
            'found': False,
            'error': str(e)
        })

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'service': 'NCAA Stats API'})

@app.route('/api/predict/xgboost', methods=['POST'])
def xgboost_predict():
    """
    XGBoost enhanced prediction endpoint
    
    Request body:
    {
        "homeTeam": "Duke",
        "awayTeam": "North Carolina", 
        "homeStats": {...},
        "awayStats": {...},
        "sport": "basketball"
    }
    """
    try:
        data = request.get_json()
        
        home_stats = data.get('homeStats', {})
        away_stats = data.get('awayStats', {})
        sport = data.get('sport', 'basketball')
        
        if not home_stats or not away_stats:
            return jsonify({'error': 'Missing team statistics'}), 400
        
        # Get XGBoost predictions
        prediction = predictor.predict(home_stats, away_stats, sport)
        
        # Add game info
        prediction['homeTeam'] = data.get('homeTeam')
        prediction['awayTeam'] = data.get('awayTeam')
        prediction['sport'] = sport
        
        return jsonify(prediction)
    
    except Exception as e:
        print(f"Error in XGBoost prediction: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/predict/batch', methods=['POST'])
def batch_predict():
    """
    Batch prediction endpoint for multiple games
    
    Request body:
    {
        "games": [
            {
                "homeTeam": "Duke",
                "awayTeam": "UNC",
                "homeStats": {...},
                "awayStats": {...},
                "sport": "basketball"
            },
            ...
        ]
    }
    """
    try:
        data = request.get_json()
        games = data.get('games', [])
        
        if not games:
            return jsonify({'error': 'No games provided'}), 400
        
        predictions = []
        for game in games:
            try:
                pred = predictor.predict(
                    game['homeStats'], 
                    game['awayStats'], 
                    game.get('sport', 'basketball')
                )
                pred['homeTeam'] = game.get('homeTeam')
                pred['awayTeam'] = game.get('awayTeam')
                predictions.append(pred)
            except Exception as e:
                print(f"Error predicting game {game.get('homeTeam')} vs {game.get('awayTeam')}: {e}")
                predictions.append({'error': str(e)})
        
        return jsonify({'predictions': predictions})
    
    except Exception as e:
        print(f"Error in batch prediction: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/train', methods=['POST'])
def train_models():
    """
    Train XGBoost models with historical data
    
    Request body:
    {
        "games": [
            {
                "homeStats": {...},
                "awayStats": {...},
                "actual_spread": 5.5,
                "actual_total": 152.0,
                "home_won": true,
                "sport": "basketball"
            },
            ...
        ]
    }
    """
    try:
        data = request.get_json()
        training_data = data.get('games', [])
        
        if not training_data:
            return jsonify({'error': 'No training data provided'}), 400
        
        if len(training_data) < 50:
            return jsonify({
                'error': 'Insufficient training data',
                'message': 'Need at least 50 games to train models',
                'provided': len(training_data)
            }), 400
        
        success = predictor.train_models(training_data)
        
        if success:
            return jsonify({
                'success': True,
                'message': f'Models trained successfully on {len(training_data)} games',
                'games_count': len(training_data)
            })
        else:
            return jsonify({
                'success': False,
                'message': 'Model training failed'
            }), 500
    
    except Exception as e:
        print(f"Error training models: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/model/info', methods=['GET'])
def model_info():
    """Get information about trained models"""
    try:
        feature_importance = predictor.get_feature_importance()
        
        return jsonify({
            'spread_model_loaded': predictor.spread_model is not None,
            'total_model_loaded': predictor.total_model is not None,
            'moneyline_model_loaded': predictor.moneyline_model is not None,
            'feature_importance': feature_importance[:10] if feature_importance else None,
            'feature_count': len(feature_importance) if feature_importance else 0
        })
    
    except Exception as e:
        print(f"Error getting model info: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/check-game-result', methods=['POST'])
def check_game_result():
    """Check if a game has completed and return the final score"""
    try:
        data = request.json
        game_id = data.get('gameId')
        home_team = data.get('homeTeam')
        away_team = data.get('awayTeam')
        game_time = data.get('gameTime')
        sport = data.get('sport', 'basketball')  # Default to basketball
        
        if not all([home_team, away_team, game_time]):
            return jsonify({'error': 'Missing required fields'}), 400
        
        print(f"\nChecking {sport} result for {away_team} @ {home_team}...")
        
        # Parse game time to get the date
        game_date = datetime.fromisoformat(game_time.replace('Z', '+00:00'))
        
        # Set the correct ESPN API URL based on sport
        if sport == 'football':
            base_url = "https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard"
        else:
            base_url = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard"
        
        # Search for the game in ESPN scoreboard for multiple days
        # Check the game day and the days around it (in case of timezone issues)
        for days_offset in [0, -1, 1]:
            from datetime import timedelta
            search_date = game_date + timedelta(days=days_offset)
            date_str = search_date.strftime('%Y%m%d')
            
            try:
                url = f"{base_url}?dates={date_str}&limit=300"
                response = requests.get(url, timeout=10)
                
                if not response.ok:
                    continue
                
                scoreboard_data = response.json()
                events = scoreboard_data.get('events', [])
                
                print(f"  Checking {len(events)} {sport} games on {date_str}")
                
                # Search for our game
                for event in events:
                    competition = event.get('competitions', [{}])[0]
                    competitors = competition.get('competitors', [])
                    
                    if len(competitors) < 2:
                        continue
                    
                    home = competitors[0] if competitors[0].get('homeAway') == 'home' else competitors[1]
                    away = competitors[1] if competitors[0].get('homeAway') == 'home' else competitors[0]
                    
                    home_name = home.get('team', {}).get('displayName', '')
                    away_name = away.get('team', {}).get('displayName', '')
                    
                    # Normalize team names for better matching
                    home_norm_search = normalize_team_name(home_team)
                    away_norm_search = normalize_team_name(away_team)
                    home_norm_found = normalize_team_name(home_name)
                    away_norm_found = normalize_team_name(away_name)
                    
                    # Check if this is our game (fuzzy match team names)
                    # Match if significant part of team name is found
                    home_match = (home_norm_search in home_norm_found or 
                                 home_norm_found in home_norm_search or
                                 # Check if major words match
                                 any(word in home_norm_found for word in home_norm_search.split() if len(word) > 3))
                    
                    away_match = (away_norm_search in away_norm_found or 
                                 away_norm_found in away_norm_search or
                                 any(word in away_norm_found for word in away_norm_search.split() if len(word) > 3))
                    
                    if home_match and away_match:
                        # Found the game!
                        print(f"    Found match: {away_name} @ {home_name}")
                        
                        status = competition.get('status', {})
                        completed = status.get('type', {}).get('completed', False)
                        
                        if completed:
                            home_score = int(home.get('score', 0))
                            away_score = int(away.get('score', 0))
                            
                            # Extract team statistics for XGBoost training
                            home_stats = home.get('statistics', [])
                            away_stats = away.get('statistics', [])
                            
                            def get_stat_value(stats_list, stat_name):
                                for stat in stats_list:
                                    if stat.get('name') == stat_name or stat.get('abbreviation') == stat_name:
                                        return float(stat.get('displayValue', 0))
                                return 0.0
                            
                            # Extract actual game statistics based on sport
                            if sport == 'football':
                                actual_stats = {
                                    'home_rushing_yards': get_stat_value(home_stats, 'rushingYards'),
                                    'away_rushing_yards': get_stat_value(away_stats, 'rushingYards'),
                                    'home_passing_yards': get_stat_value(home_stats, 'netPassingYards'),
                                    'away_passing_yards': get_stat_value(away_stats, 'netPassingYards'),
                                    'home_total_yards': get_stat_value(home_stats, 'totalYards'),
                                    'away_total_yards': get_stat_value(away_stats, 'totalYards'),
                                    'home_turnovers': get_stat_value(home_stats, 'turnovers'),
                                    'away_turnovers': get_stat_value(away_stats, 'turnovers'),
                                    'home_third_down_conv': get_stat_value(home_stats, 'thirdDownConversions'),
                                    'away_third_down_conv': get_stat_value(away_stats, 'thirdDownConversions'),
                                    'home_time_of_possession': get_stat_value(home_stats, 'possessionTime'),
                                    'away_time_of_possession': get_stat_value(away_stats, 'possessionTime'),
                                }
                                print(f"  ✓ Football game completed: {away_name} {away_score} @ {home_name} {home_score}")
                                print(f"    Stats: Home Rushing={actual_stats['home_rushing_yards']}, Away Rushing={actual_stats['away_rushing_yards']}")
                            else:
                                # Basketball stats
                                actual_stats = {
                                    'home_fg_pct': get_stat_value(home_stats, 'fieldGoalPct'),
                                    'away_fg_pct': get_stat_value(away_stats, 'fieldGoalPct'),
                                    'home_3p_pct': get_stat_value(home_stats, 'threePointFieldGoalPct'),
                                    'away_3p_pct': get_stat_value(away_stats, 'threePointFieldGoalPct'),
                                    'home_ft_pct': get_stat_value(home_stats, 'freeThrowPct'),
                                    'away_ft_pct': get_stat_value(away_stats, 'freeThrowPct'),
                                    'home_rebounds': get_stat_value(home_stats, 'rebounds'),
                                    'away_rebounds': get_stat_value(away_stats, 'rebounds'),
                                    'home_assists': get_stat_value(home_stats, 'assists'),
                                    'away_assists': get_stat_value(away_stats, 'assists'),
                                    'home_fgm': get_stat_value(home_stats, 'fieldGoalsMade'),
                                    'away_fgm': get_stat_value(away_stats, 'fieldGoalsMade'),
                                    'home_fga': get_stat_value(home_stats, 'fieldGoalsAttempted'),
                                    'away_fga': get_stat_value(away_stats, 'fieldGoalsAttempted'),
                                }
                                print(f"  ✓ Basketball game completed: {away_name} {away_score} @ {home_name} {home_score}")
                                print(f"    Stats: Home FG%={actual_stats['home_fg_pct']}, Away FG%={actual_stats['away_fg_pct']}")
                            
                            return jsonify({
                                'completed': True,
                                'homeScore': home_score,
                                'awayScore': away_score,
                                'homeTeam': home_name,
                                'awayTeam': away_name,
                                'actualStats': actual_stats,
                                'sport': sport
                            })
                        else:
                            print(f"  ⏱ Game not completed yet")
                            return jsonify({'completed': False})
                
                # No match found on this date, continue to next date
                
            except Exception as e:
                print(f"  Error checking date {date_str}: {e}")
                continue
        
        # Game not found on any date
        print(f"  ✗ Game not found in any date")
        return jsonify({'completed': False, 'error': 'Game not found'})
    
    except Exception as e:
        print(f"Error checking game result: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/model/collect-result', methods=['POST'])
def collect_game_result():
    """Collect completed game results for model retraining"""
    try:
        data = request.json
        
        # Validate required fields
        required = ['prediction_features', 'actual_spread', 'actual_total', 'actual_winner']
        if not all(field in data for field in required):
            return jsonify({'error': f'Missing required fields: {required}'}), 400
        
        # Store the result
        retraining_pipeline.collect_game_result(data)
        
        return jsonify({
            'status': 'success',
            'message': 'Game result collected for future retraining'
        })
    
    except Exception as e:
        print(f"Error collecting game result: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/model/stats', methods=['GET'])
def model_stats():
    """Get current model training statistics"""
    try:
        stats = retraining_pipeline.get_model_stats()
        return jsonify(stats)
    
    except Exception as e:
        print(f"Error getting model stats: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/model/trigger-retrain', methods=['POST'])
def trigger_retrain():
    """Manually trigger model retraining (admin endpoint)"""
    try:
        retraining_pipeline.retrain_models()
        stats = retraining_pipeline.get_model_stats()
        
        return jsonify({
            'status': 'success',
            'message': 'Models retrained successfully',
            'stats': stats
        })
    
    except Exception as e:
        print(f"Error triggering retrain: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/teams/<sport>', methods=['GET'])
def get_teams_list(sport):
    """Get list of all teams for a sport"""
    try:
        if sport not in ['basketball', 'football']:
            return jsonify({'error': 'Invalid sport. Use basketball or football'}), 400
        
        db = basketball_teams_db if sport == 'basketball' else football_teams_db
        
        if not db:
            load_teams_database(sport)
            db = basketball_teams_db if sport == 'basketball' else football_teams_db
        
        # Get unique teams (deduplicate by ID)
        unique_teams = {}
        for key, team_info in db.items():
            team_id = team_info['id']
            if team_id not in unique_teams:
                unique_teams[team_id] = team_info
        
        teams_list = list(unique_teams.values())
        
        return jsonify({
            'sport': sport,
            'count': len(teams_list),
            'teams': teams_list
        })
    
    except Exception as e:
        print(f"Error getting teams list: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/teams/refresh/<sport>', methods=['POST'])
def refresh_teams_database(sport):
    """Force refresh team database from ESPN API"""
    try:
        if sport not in ['basketball', 'football']:
            return jsonify({'error': 'Invalid sport. Use basketball or football'}), 400
        
        # Delete cached file
        file_path = BASKETBALL_TEAMS_FILE if sport == 'basketball' else FOOTBALL_TEAMS_FILE
        if os.path.exists(file_path):
            os.remove(file_path)
            print(f"Deleted cache file: {file_path}")
        
        # Reload from ESPN
        load_teams_database(sport)
        
        db = basketball_teams_db if sport == 'basketball' else football_teams_db
        unique_count = len(set(team_info['id'] for team_info in db.values()))
        
        return jsonify({
            'status': 'success',
            'message': f'Refreshed {sport} teams database',
            'teams_loaded': unique_count
        })
    
    except Exception as e:
        print(f"Error refreshing teams database: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    # Load team databases at startup
    print("\n" + "="*60)
    print("🏀 Initializing NCAA Sports Betting Predictor Backend")
    print("="*60)
    
    print("\nLoading team databases...")
    load_teams_database('basketball')
    load_teams_database('football')
    
    print("\n" + "="*60)
    print("✓ Backend ready!")
    print("="*60 + "\n")
    
    app.run(debug=True, host='0.0.0.0', port=5000)
