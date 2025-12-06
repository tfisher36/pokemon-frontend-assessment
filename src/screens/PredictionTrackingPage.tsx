import React, { useState, useEffect } from 'react';
import { Button, Card, Row, Col, Tag, Progress, Alert, Typography, Space, Statistic } from 'antd';
import { Link } from 'react-router-dom';
import { Navigation } from '../components/Navigation';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  DeleteOutlined,
  ReloadOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import {
  getSavedPredictions,
  getStoredResults,
  processPendingPredictions,
  calculateAccuracyMetrics,
  clearOldPredictions,
  clearFailedChecks,
  PredictionResult,
  SavedPrediction,
} from '../utils/predictionTracking';

const { Title, Text, Paragraph } = Typography;

const PredictionTrackingPage: React.FC = () => {
  const [savedPredictions, setSavedPredictions] = useState<SavedPrediction[]>([]);
  const [results, setResults] = useState<PredictionResult[]>([]);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const loadData = () => {
    setSavedPredictions(getSavedPredictions());
    setResults(getStoredResults());
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleProcessPending = async () => {
    setProcessing(true);
    setStatusMessage('Checking for completed games...');

    try {
      const { processed } = await processPendingPredictions();
      setStatusMessage(
        processed > 0 ? `✅ Processed ${processed} new results` : 'No new completed games found',
      );
      loadData();
    } catch (error) {
      setStatusMessage('❌ Error processing predictions');
    } finally {
      setProcessing(false);
    }
  };

  const handleClearOld = () => {
    clearOldPredictions();
    setStatusMessage('🗑️ Cleared predictions older than 7 days');
    loadData();
  };

  const metrics = calculateAccuracyMetrics(results);

  const pendingPredictions = savedPredictions.filter((pred) => {
    const gameTime = new Date(pred.gameTime);
    const now = new Date();
    return gameTime > now;
  });

  const completedPredictions = savedPredictions.filter((pred) => {
    const gameTime = new Date(pred.gameTime);
    const now = new Date();
    const timeSinceStart = now.getTime() - gameTime.getTime();
    const threeHours = 3 * 60 * 60 * 1000;
    return timeSinceStart > threeHours;
  });

  const unprocessedCount = completedPredictions.filter(
    (pred) => !results.find((r) => r.savedPrediction.gameId === pred.gameId),
  ).length;

  return (
    <>
      <Navigation />
      <div style={{ padding: '24px', backgroundColor: '#1f1f1f', minHeight: '100vh' }}>
        <Title level={2} style={{ color: '#ffffff' }}>
          Prediction Tracking
        </Title>

        <Paragraph style={{ color: 'rgba(255, 255, 255, 0.7)' }}>
          Track predictions before games start and verify accuracy after completion •{' '}
          <Link to="/bets" style={{ color: '#1890ff' }}>
            <DollarOutlined /> Track Your Actual Bets
          </Link>
        </Paragraph>

        {/* Action Buttons */}
        <Space style={{ marginBottom: 24 }}>
          <Button
            type="primary"
            icon={processing ? <SyncOutlined spin /> : <CheckCircleOutlined />}
            onClick={handleProcessPending}
            disabled={processing || unprocessedCount === 0}
          >
            {processing ? 'Processing...' : `Check Results (${unprocessedCount} pending)`}
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              clearFailedChecks();
              setStatusMessage('🔄 Cleared failed checks - will retry fetching results');
            }}
          >
            Retry Failed
          </Button>
          <Button icon={<DeleteOutlined />} onClick={handleClearOld}>
            Clear Old Data
          </Button>
          <Button icon={<ReloadOutlined />} onClick={loadData}>
            Refresh
          </Button>
        </Space>

        {statusMessage && (
          <Alert
            message={statusMessage}
            type="info"
            closable
            onClose={() => setStatusMessage('')}
            style={{ marginBottom: 24 }}
          />
        )}

        {/* Overview Stats */}
        <Row gutter={[16, 16]} style={{ marginBottom: 32 }}>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Total Predictions"
                value={savedPredictions.length}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Upcoming Games"
                value={pendingPredictions.length}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Awaiting Results"
                value={unprocessedCount}
                valueStyle={{ color: '#faad14' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Verified Results"
                value={results.length}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
        </Row>

        {/* Accuracy Metrics */}
        {results.length > 0 && (
          <Card title="Overall Accuracy" style={{ marginBottom: 32 }}>
            <Row gutter={[24, 24]}>
              <Col xs={24} md={12}>
                <Space direction="vertical" style={{ width: '100%' }} size="large">
                  <div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}
                    >
                      <Text>Moneyline</Text>
                      <Text strong>{metrics.moneylineAccuracy.toFixed(1)}%</Text>
                    </div>
                    <Progress percent={metrics.moneylineAccuracy} strokeColor="#52c41a" />
                  </div>
                  <div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}
                    >
                      <Text>Spread</Text>
                      <Text strong>{metrics.spreadAccuracy.toFixed(1)}%</Text>
                    </div>
                    <Progress percent={metrics.spreadAccuracy} strokeColor="#1890ff" />
                  </div>
                  <div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}
                    >
                      <Text>Over/Under</Text>
                      <Text strong>{metrics.overUnderAccuracy.toFixed(1)}%</Text>
                    </div>
                    <Progress percent={metrics.overUnderAccuracy} strokeColor="#722ed1" />
                  </div>
                </Space>
              </Col>
              <Col xs={24} md={12}>
                <Space direction="vertical" style={{ width: '100%' }} size="large">
                  <div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}
                    >
                      <Text>Best Bet</Text>
                      <Text strong>{metrics.bestBetAccuracy.toFixed(1)}%</Text>
                    </div>
                    <Progress percent={metrics.bestBetAccuracy} strokeColor="#fa8c16" />
                  </div>
                  <div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}
                    >
                      <Text>High Confidence (&gt;75%)</Text>
                      <Text strong>{metrics.highConfidenceAccuracy.toFixed(1)}%</Text>
                    </div>
                    <Progress percent={metrics.highConfidenceAccuracy} strokeColor="#eb2f96" />
                  </div>
                  <div style={{ marginTop: 16 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Avg confidence (correct): {metrics.avgConfidenceCorrect.toFixed(1)}%
                      <br />
                      Avg confidence (incorrect): {metrics.avgConfidenceIncorrect.toFixed(1)}%
                    </Text>
                  </div>
                </Space>
              </Col>
            </Row>
          </Card>
        )}

        {/* Results Table */}
        <Title level={4} style={{ marginTop: 32 }}>
          Verified Results
        </Title>
        {results.length === 0 ? (
          <Alert
            message="No results yet. Predictions will be automatically verified after games complete."
            type="info"
          />
        ) : (
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            {results
              .slice()
              .reverse()
              .map((result) => (
                <Card key={`result-${result.savedPrediction.gameId}`} style={{ width: '100%' }}>
                  <Row justify="space-between" style={{ marginBottom: 16 }}>
                    <Col>
                      <Title level={5} style={{ margin: 0 }}>
                        {result.savedPrediction.awayTeam} @ {result.savedPrediction.homeTeam}
                      </Title>
                      <Text type="secondary">
                        {new Date(result.savedPrediction.gameTime).toLocaleString()}
                      </Text>
                    </Col>
                    <Col style={{ textAlign: 'right' }}>
                      <Title level={5} style={{ margin: 0 }}>
                        {result.actualResult.awayScore} - {result.actualResult.homeScore}
                      </Title>
                      <Text type="secondary">Final Score</Text>
                    </Col>
                  </Row>

                  <Row gutter={[16, 16]}>
                    <Col xs={24} sm={12} md={6}>
                      <Card
                        size="small"
                        style={{
                          background: result.accuracy.moneyline.correct ? '#f6ffed' : '#fff1f0',
                          borderColor: result.accuracy.moneyline.correct ? '#b7eb8f' : '#ffa39e',
                        }}
                      >
                        <Text strong style={{ display: 'block', fontSize: 11 }}>
                          MONEYLINE
                        </Text>
                        <Text style={{ display: 'block', marginTop: 4 }}>
                          {result.accuracy.moneyline.predicted}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {result.accuracy.moneyline.confidence.toFixed(0)}% confidence
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <Tag
                            color={result.accuracy.moneyline.correct ? 'success' : 'error'}
                            icon={
                              result.accuracy.moneyline.correct ? (
                                <CheckCircleOutlined />
                              ) : (
                                <CloseCircleOutlined />
                              )
                            }
                          >
                            {result.accuracy.moneyline.correct ? 'CORRECT' : 'INCORRECT'}
                          </Tag>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} md={6}>
                      <Card
                        size="small"
                        style={{
                          background: result.accuracy.spread.correct ? '#f6ffed' : '#fff1f0',
                          borderColor: result.accuracy.spread.correct ? '#b7eb8f' : '#ffa39e',
                        }}
                      >
                        <Text strong style={{ display: 'block', fontSize: 11 }}>
                          SPREAD
                        </Text>
                        <Text style={{ display: 'block', marginTop: 4 }}>
                          {result.accuracy.spread.predicted}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {result.accuracy.spread.confidence.toFixed(0)}% confidence
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <Tag
                            color={result.accuracy.spread.correct ? 'success' : 'error'}
                            icon={
                              result.accuracy.spread.correct ? (
                                <CheckCircleOutlined />
                              ) : (
                                <CloseCircleOutlined />
                              )
                            }
                          >
                            {result.accuracy.spread.correct ? 'CORRECT' : 'INCORRECT'}
                          </Tag>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} md={6}>
                      <Card
                        size="small"
                        style={{
                          background: result.accuracy.overUnder.correct ? '#f6ffed' : '#fff1f0',
                          borderColor: result.accuracy.overUnder.correct ? '#b7eb8f' : '#ffa39e',
                        }}
                      >
                        <Text strong style={{ display: 'block', fontSize: 11 }}>
                          OVER/UNDER
                        </Text>
                        <Text style={{ display: 'block', marginTop: 4 }}>
                          {result.accuracy.overUnder.predicted}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {result.accuracy.overUnder.confidence.toFixed(0)}% confidence
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <Tag
                            color={result.accuracy.overUnder.correct ? 'success' : 'error'}
                            icon={
                              result.accuracy.overUnder.correct ? (
                                <CheckCircleOutlined />
                              ) : (
                                <CloseCircleOutlined />
                              )
                            }
                          >
                            {result.accuracy.overUnder.correct ? 'CORRECT' : 'INCORRECT'}
                          </Tag>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} md={6}>
                      <Card
                        size="small"
                        style={{
                          background: result.accuracy.bestBet.correct ? '#f6ffed' : '#fff1f0',
                          borderColor: result.accuracy.bestBet.correct ? '#b7eb8f' : '#ffa39e',
                        }}
                      >
                        <Text strong style={{ display: 'block', fontSize: 11 }}>
                          BEST BET
                        </Text>
                        <Text style={{ display: 'block', marginTop: 4 }}>
                          {result.savedPrediction.predictions.bestBet.type.toUpperCase()}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {result.accuracy.bestBet.confidence.toFixed(0)}% confidence
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <Tag
                            color={result.accuracy.bestBet.correct ? 'success' : 'error'}
                            icon={
                              result.accuracy.bestBet.correct ? (
                                <CheckCircleOutlined />
                              ) : (
                                <CloseCircleOutlined />
                              )
                            }
                          >
                            {result.accuracy.bestBet.correct ? 'CORRECT' : 'INCORRECT'}
                          </Tag>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                </Card>
              ))}
          </Space>
        )}

        {/* Upcoming Predictions */}
        <Title level={4} style={{ marginTop: 32 }}>
          Upcoming Games with Predictions
        </Title>
        {pendingPredictions.length === 0 ? (
          <Alert
            message="No upcoming predictions. Visit the Basketball page to generate predictions and they will be automatically saved."
            type="info"
          />
        ) : (
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            {pendingPredictions
              .slice()
              .reverse()
              .map((pred) => (
                <Card key={`pending-${pred.gameId}`} style={{ width: '100%' }}>
                  <Row justify="space-between" style={{ marginBottom: 16 }}>
                    <Col>
                      <Title level={5} style={{ margin: 0 }}>
                        {pred.awayTeam} @ {pred.homeTeam}
                      </Title>
                      <Text type="secondary">{new Date(pred.gameTime).toLocaleString()}</Text>
                    </Col>
                    <Col>
                      <Tag color="blue" icon={<ClockCircleOutlined />}>
                        Upcoming
                      </Tag>
                    </Col>
                  </Row>

                  <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                    <Col xs={24} md={8}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        MONEYLINE: {pred.predictions.moneyline.pick} (
                        {pred.predictions.moneyline.confidence.toFixed(0)}%)
                      </Text>
                    </Col>
                    <Col xs={24} md={8}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        SPREAD: {pred.predictions.spread.pick} (
                        {pred.predictions.spread.confidence.toFixed(0)}%)
                      </Text>
                    </Col>
                    <Col xs={24} md={8}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        O/U: {pred.predictions.overUnder.pick} (
                        {pred.predictions.overUnder.confidence.toFixed(0)}%)
                      </Text>
                    </Col>
                  </Row>

                  <Card
                    size="small"
                    style={{
                      background: '#e6f7ff',
                      borderColor: '#91d5ff',
                    }}
                  >
                    <Text strong style={{ display: 'block' }}>
                      Best Bet: {pred.predictions.bestBet.type.toUpperCase()} -{' '}
                      {pred.predictions.bestBet.pick}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {pred.predictions.bestBet.confidence.toFixed(0)}% confidence •{' '}
                      {pred.predictions.bestBet.reasoning}
                    </Text>
                  </Card>
                </Card>
              ))}
          </Space>
        )}
      </div>
    </>
  );
};

export default PredictionTrackingPage;
