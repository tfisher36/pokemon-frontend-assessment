import React, { useState, useEffect } from 'react';
import { Navigation } from '../components/Navigation';
import {
  Button,
  Card,
  Row,
  Col,
  Tag,
  Statistic,
  Space,
  Typography,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Radio,
  Table,
  message,
  Tabs,
  Divider,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  DollarOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
} from '@ant-design/icons';
import {
  saveBet,
  getAllBets,
  calculateBettingStats,
  settleSingleBet,
  settleParlayBet,
  deleteBet,
  exportBetsToCSV,
  calculatePayout,
  calculateParlayOdds,
  updateBet,
  Bet,
  SingleBet,
  ParlayBet,
  ParlayLeg,
} from '../utils/betTracking';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const BetTrackerPage: React.FC = () => {
  const [bets, setBets] = useState<Bet[]>([]);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [settleModalVisible, setSettleModalVisible] = useState(false);
  const [selectedBet, setSelectedBet] = useState<Bet | null>(null);
  const [betForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [settleForm] = Form.useForm();
  const [parlayLegs, setParlayLegs] = useState<Omit<ParlayLeg, 'result'>[]>([]);
  const [editParlayLegs, setEditParlayLegs] = useState<Omit<ParlayLeg, 'result'>[]>([]);
  const [calculatedPayout, setCalculatedPayout] = useState<number>(0);
  const [editCalculatedPayout, setEditCalculatedPayout] = useState<number>(0);

  const loadBets = () => {
    setBets(getAllBets());
  };

  useEffect(() => {
    loadBets();

    // Check for quick-add data from predictions page
    const quickAddData = localStorage.getItem('quickAddBet');
    const quickAddParlayData = localStorage.getItem('quickAddParlay');

    if (quickAddData) {
      try {
        const betData = JSON.parse(quickAddData);

        if (betData.type === 'parlay' && quickAddParlayData) {
          // Handle parlay quick-add
          const savedParlayLegs = JSON.parse(quickAddParlayData);
          setAddModalVisible(true);
          setTimeout(() => {
            betForm.setFieldsValue({
              betType: 'parlay',
            });
            setParlayLegs(savedParlayLegs);

            // Calculate combined odds
            if (savedParlayLegs.length > 0) {
              const combinedOdds = calculateParlayOdds(savedParlayLegs.map((leg: any) => leg.odds));
              betForm.setFieldsValue({ totalOdds: combinedOdds });
            }
          }, 100);
          // Clear both quick-add data items
          localStorage.removeItem('quickAddBet');
          localStorage.removeItem('quickAddParlay');
        } else if (betData.type === 'single') {
          // Handle single bet quick-add
          setAddModalVisible(true);
          setTimeout(() => {
            betForm.setFieldsValue({
              betType: 'single',
              game: betData.game,
              gameTime: betData.gameTime,
              type: betData.betType,
              pick: betData.pick,
              odds: betData.odds,
            });
          }, 100);
          // Clear the quick-add data
          localStorage.removeItem('quickAddBet');
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error loading quick-add data:', error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = calculateBettingStats();

  const handleAddBet = () => {
    betForm.resetFields();
    setParlayLegs([]);
    setCalculatedPayout(0);
    setAddModalVisible(true);
  };

  const handleBetTypeChange = (betType: string) => {
    const stake = betForm.getFieldValue('stake') || 0;
    const odds = betForm.getFieldValue('odds') || 0;

    if (betType === 'single' && stake && odds) {
      setCalculatedPayout(calculatePayout(stake, odds));
    }
  };

  const handleAddParlayLeg = () => {
    const game = betForm.getFieldValue('parlayGame');
    const betType = betForm.getFieldValue('parlayBetType');
    const pick = betForm.getFieldValue('parlayPick');
    const odds = betForm.getFieldValue('parlayOdds');

    if (!game || !betType || !pick || !odds) {
      message.error('Please fill all parlay leg fields');
      return;
    }

    const newLeg: Omit<ParlayLeg, 'result'> = {
      game,
      betType,
      pick,
      odds,
    };

    const updatedLegs = [...parlayLegs, newLeg];
    setParlayLegs(updatedLegs);

    // Calculate combined odds
    const combinedOdds = calculateParlayOdds(updatedLegs);
    betForm.setFieldsValue({ totalOdds: combinedOdds });

    const stake = betForm.getFieldValue('stake') || 0;
    if (stake) {
      setCalculatedPayout(calculatePayout(stake, combinedOdds));
    }

    // Clear parlay leg fields
    betForm.setFieldsValue({
      parlayGame: '',
      parlayBetType: undefined,
      parlayPick: '',
      parlayOdds: undefined,
    });
  };

  const handleRemoveParlayLeg = (index: number) => {
    const updatedLegs = parlayLegs.filter((_, i) => i !== index);
    setParlayLegs(updatedLegs);

    if (updatedLegs.length > 0) {
      const combinedOdds = calculateParlayOdds(updatedLegs);
      betForm.setFieldsValue({ totalOdds: combinedOdds });

      const stake = betForm.getFieldValue('stake') || 0;
      if (stake) {
        setCalculatedPayout(calculatePayout(stake, combinedOdds));
      }
    } else {
      betForm.setFieldsValue({ totalOdds: undefined });
      setCalculatedPayout(0);
    }
  };

  const handleSubmitBet = async () => {
    try {
      const values = await betForm.validateFields();
      const { betType } = values;

      if (betType === 'single') {
        const newBet: Omit<SingleBet, 'id'> = {
          type: 'single',
          betType: values.singleBetType,
          game: values.game,
          pick: values.pick,
          odds: values.odds,
          stake: values.stake,
          dateTime: new Date().toISOString(),
          gameTime: values.gameTime,
          status: 'pending',
          notes: values.notes,
        };
        saveBet(newBet);
        message.success('Single bet added successfully!');
      } else {
        if (parlayLegs.length < 2) {
          message.error('Parlay must have at least 2 legs');
          return;
        }

        const newBet: Omit<ParlayBet, 'id'> = {
          type: 'parlay',
          legs: parlayLegs,
          totalOdds: values.totalOdds,
          stake: values.stake,
          dateTime: new Date().toISOString(),
          status: 'pending',
          notes: values.notes,
        };
        saveBet(newBet);
        message.success(`${parlayLegs.length}-leg parlay added successfully!`);
      }

      setAddModalVisible(false);
      loadBets();
    } catch (error) {
      message.error('Please fill all required fields');
    }
  };

  const handleSettleBet = (bet: Bet) => {
    setSelectedBet(bet);
    settleForm.resetFields();

    if (bet.type === 'parlay') {
      const initialValues: any = {};
      bet.legs.forEach((leg, index) => {
        initialValues[`leg_${index}`] = undefined;
      });
      settleForm.setFieldsValue(initialValues);
    }

    setSettleModalVisible(true);
  };

  const handleSubmitSettle = async () => {
    try {
      if (!selectedBet) return;

      if (selectedBet.type === 'single') {
        const values = await settleForm.validateFields();
        const won = values.result === 'won';
        settleSingleBet(selectedBet.id, won, values.finalScore);
        message.success('Bet settled successfully!');
      } else {
        const values = await settleForm.validateFields();
        const legResults: boolean[] = selectedBet.legs.map(
          (_, index) => values[`leg_${index}`] === 'won',
        );
        settleParlayBet(selectedBet.id, legResults);
        message.success('Parlay settled successfully!');
      }

      setSettleModalVisible(false);
      setSelectedBet(null);
      loadBets();
    } catch (error) {
      message.error('Please fill all required fields');
    }
  };

  const handleDeleteBet = (betId: string) => {
    deleteBet(betId);
    message.success('Bet deleted');
    loadBets();
  };

  const handleEditBet = (bet: Bet) => {
    setSelectedBet(bet);
    editForm.resetFields();

    if (bet.type === 'single') {
      const singleBet = bet as SingleBet;
      editForm.setFieldsValue({
        betType: 'single',
        game: singleBet.game,
        gameTime: singleBet.gameTime,
        type: singleBet.betType,
        pick: singleBet.pick,
        odds: singleBet.odds,
        stake: singleBet.stake,
      });
      // Calculate payout
      const payout = calculatePayout(singleBet.odds, singleBet.stake);
      setEditCalculatedPayout(payout);
    } else {
      const parlayBet = bet as ParlayBet;
      setEditParlayLegs(parlayBet.legs);
      editForm.setFieldsValue({
        betType: 'parlay',
        totalOdds: parlayBet.totalOdds,
        stake: parlayBet.stake,
      });
      // Calculate payout
      const payout = calculatePayout(parlayBet.totalOdds, parlayBet.stake);
      setEditCalculatedPayout(payout);
    }

    setEditModalVisible(true);
  };

  const handleSubmitEdit = async () => {
    try {
      if (!selectedBet) return;

      const values = await editForm.validateFields();

      if (values.betType === 'single') {
        const updatedBet: SingleBet = {
          ...(selectedBet as SingleBet),
          game: values.game,
          gameTime: values.gameTime,
          betType: values.type,
          pick: values.pick,
          odds: values.odds,
          stake: values.stake,
        };
        updateBet(updatedBet.id, updatedBet);
      } else {
        const updatedBet: ParlayBet = {
          ...(selectedBet as ParlayBet),
          legs: editParlayLegs,
          totalOdds: values.totalOdds,
          stake: values.stake,
        };
        updateBet(updatedBet.id, updatedBet);
      }

      message.success('Bet updated successfully!');
      setEditModalVisible(false);
      setSelectedBet(null);
      setEditParlayLegs([]);
      editForm.resetFields();
      loadBets();
    } catch (error) {
      message.error('Please fill all required fields');
    }
  };

  const handleExportCSV = () => {
    const csv = exportBetsToCSV();
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bet-tracker-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    message.success('Bets exported to CSV');
  };

  const pendingBets = bets.filter((b) => b.status === 'pending');
  const settledBets = bets.filter((b) => b.status !== 'pending');

  const columns = [
    {
      title: 'Date',
      dataIndex: 'dateTime',
      key: 'dateTime',
      render: (date: string) => new Date(date).toLocaleDateString(),
      sorter: (a: Bet, b: Bet) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (type: string, record: Bet) => {
        if (type === 'single') {
          return <Tag color="blue">Single</Tag>;
        }
        return <Tag color="purple">{(record as ParlayBet).legs.length}-Leg Parlay</Tag>;
      },
    },
    {
      title: 'Game/Pick',
      key: 'game',
      render: (_: any, record: Bet) => {
        if (record.type === 'single') {
          return (
            <div>
              <Text strong>{record.game}</Text>
              <br />
              <Text type="secondary">{record.pick}</Text>
            </div>
          );
        }
        return (
          <div>
            {record.legs.map((leg) => (
              <div key={`leg-display-${record.id}-${leg.game}-${leg.pick}`}>
                <Text style={{ fontSize: 12 }}>
                  {leg.game}: {leg.pick}
                </Text>
              </div>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Odds',
      key: 'odds',
      render: (_: any, record: Bet) => {
        const odds = record.type === 'single' ? record.odds : record.totalOdds;
        return <Text>{odds > 0 ? `+${odds}` : odds}</Text>;
      },
    },
    {
      title: 'Stake',
      dataIndex: 'stake',
      key: 'stake',
      render: (stake: number) => `$${stake.toFixed(2)}`,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const colors = {
          pending: 'default',
          won: 'success',
          lost: 'error',
          push: 'warning',
        };
        return <Tag color={colors[status as keyof typeof colors]}>{status.toUpperCase()}</Tag>;
      },
      filters: [
        { text: 'Pending', value: 'pending' },
        { text: 'Won', value: 'won' },
        { text: 'Lost', value: 'lost' },
        { text: 'Push', value: 'push' },
      ],
      onFilter: (value: any, record: Bet) => record.status === value,
    },
    {
      title: 'Profit',
      key: 'profit',
      render: (_: any, record: Bet) => {
        if (record.status === 'pending') return <Text type="secondary">-</Text>;
        const profit = record.result?.profit || 0;
        return (
          <Text strong style={{ color: profit > 0 ? '#52c41a' : '#ff4d4f' }}>
            {profit > 0 ? '+' : ''}${profit.toFixed(2)}
          </Text>
        );
      },
      sorter: (a: Bet, b: Bet) => (a.result?.profit || 0) - (b.result?.profit || 0),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: Bet) => (
        <Space>
          {record.status === 'pending' && (
            <>
              <Button size="small" onClick={() => handleEditBet(record)} icon={<EditOutlined />}>
                Edit
              </Button>
              <Button size="small" type="primary" onClick={() => handleSettleBet(record)}>
                Settle
              </Button>
            </>
          )}
          <Popconfirm
            title="Delete this bet?"
            onConfirm={() => handleDeleteBet(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Navigation />
      <div style={{ padding: '24px' }}>
        <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
          <Col>
            <Title level={2}>Bet Tracker</Title>
            <Text type="secondary">Track your actual bets and compare with predictions</Text>
          </Col>
          <Col>
            <Space>
              <Button icon={<DownloadOutlined />} onClick={handleExportCSV}>
                Export CSV
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAddBet}>
                Add Bet
              </Button>
            </Space>
          </Col>
        </Row>

        {/* Statistics Overview */}
        <Row gutter={[16, 16]} style={{ marginBottom: 32 }}>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Total Bets"
                value={stats.totalBets}
                prefix={<DollarOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {stats.pendingBets} pending
              </Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Win Rate"
                value={stats.winRate.toFixed(1)}
                suffix="%"
                valueStyle={{ color: stats.winRate >= 52.4 ? '#52c41a' : '#ff4d4f' }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {stats.wonBets}W - {stats.lostBets}L
              </Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Net Profit"
                value={stats.netProfit.toFixed(2)}
                prefix="$"
                valueStyle={{ color: stats.netProfit >= 0 ? '#52c41a' : '#ff4d4f' }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                ROI: {stats.roi.toFixed(1)}%
              </Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card>
              <Statistic
                title="Total Staked"
                value={stats.totalStaked.toFixed(2)}
                prefix="$"
                valueStyle={{ color: '#722ed1' }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                Avg: ${stats.avgStake.toFixed(2)}
              </Text>
            </Card>
          </Col>
        </Row>

        {/* Performance Breakdown */}
        <Card title="Performance Breakdown" style={{ marginBottom: 24 }}>
          <Row gutter={[24, 24]}>
            <Col xs={24} md={12}>
              <Title level={5}>By Bet Structure</Title>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Row justify="space-between">
                  <Text>Single Bets:</Text>
                  <Text strong>
                    {stats.singleBets.won}/{stats.singleBets.total} (
                    {stats.singleBets.winRate.toFixed(1)}%) • ${stats.singleBets.profit.toFixed(2)}
                  </Text>
                </Row>
                <Row justify="space-between">
                  <Text>Parlay Bets:</Text>
                  <Text strong>
                    {stats.parlayBets.won}/{stats.parlayBets.total} (
                    {stats.parlayBets.winRate.toFixed(1)}%) • ${stats.parlayBets.profit.toFixed(2)}
                  </Text>
                </Row>
              </Space>
            </Col>
            <Col xs={24} md={12}>
              <Title level={5}>By Bet Type</Title>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Row justify="space-between">
                  <Text>Moneyline:</Text>
                  <Text strong>
                    {stats.byBetType.moneyline.won}/{stats.byBetType.moneyline.total} (
                    {stats.byBetType.moneyline.winRate.toFixed(1)}%) • $
                    {stats.byBetType.moneyline.profit.toFixed(2)}
                  </Text>
                </Row>
                <Row justify="space-between">
                  <Text>Spread:</Text>
                  <Text strong>
                    {stats.byBetType.spread.won}/{stats.byBetType.spread.total} (
                    {stats.byBetType.spread.winRate.toFixed(1)}%) • $
                    {stats.byBetType.spread.profit.toFixed(2)}
                  </Text>
                </Row>
                <Row justify="space-between">
                  <Text>Over/Under:</Text>
                  <Text strong>
                    {stats.byBetType.overUnder.won}/{stats.byBetType.overUnder.total} (
                    {stats.byBetType.overUnder.winRate.toFixed(1)}%) • $
                    {stats.byBetType.overUnder.profit.toFixed(2)}
                  </Text>
                </Row>
              </Space>
            </Col>
          </Row>
        </Card>

        {/* Bets Table */}
        <Tabs defaultActiveKey="all">
          <Tabs.TabPane tab={`All Bets (${bets.length})`} key="all">
            <Table
              dataSource={bets}
              columns={columns}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 'max-content' }}
            />
          </Tabs.TabPane>
          <Tabs.TabPane tab={`Pending (${pendingBets.length})`} key="pending">
            <Table
              dataSource={pendingBets}
              columns={columns}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 'max-content' }}
            />
          </Tabs.TabPane>
          <Tabs.TabPane tab={`Settled (${settledBets.length})`} key="settled">
            <Table
              dataSource={settledBets}
              columns={columns}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 'max-content' }}
            />
          </Tabs.TabPane>
        </Tabs>

        {/* Add Bet Modal */}
        <Modal
          title="Add New Bet"
          open={addModalVisible}
          onOk={handleSubmitBet}
          onCancel={() => setAddModalVisible(false)}
          width={700}
          okText="Add Bet"
        >
          <Form form={betForm} layout="vertical" initialValues={{ betType: 'single' }}>
            <Form.Item name="betType" label="Bet Type">
              <Radio.Group onChange={(e) => handleBetTypeChange(e.target.value)}>
                <Radio value="single">Single Bet</Radio>
                <Radio value="parlay">Parlay</Radio>
              </Radio.Group>
            </Form.Item>

            <Form.Item noStyle shouldUpdate={(prev, curr) => prev.betType !== curr.betType}>
              {({ getFieldValue }) =>
                getFieldValue('betType') === 'single' ? (
                  <>
                    <Form.Item
                      name="game"
                      label="Game"
                      rules={[{ required: true, message: 'Please enter game' }]}
                    >
                      <Input placeholder="e.g., Duke @ UNC" />
                    </Form.Item>

                    <Form.Item
                      name="singleBetType"
                      label="Bet Type"
                      rules={[{ required: true, message: 'Please select bet type' }]}
                    >
                      <Select placeholder="Select bet type">
                        <Option value="moneyline">Moneyline</Option>
                        <Option value="spread">Spread</Option>
                        <Option value="overUnder">Over/Under</Option>
                      </Select>
                    </Form.Item>

                    <Form.Item
                      name="pick"
                      label="Pick"
                      rules={[{ required: true, message: 'Please enter pick' }]}
                    >
                      <Input placeholder="e.g., Duke -5.5, Over 145.5" />
                    </Form.Item>

                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item
                          name="odds"
                          label="Odds (American)"
                          rules={[{ required: true, message: 'Please enter odds' }]}
                        >
                          <InputNumber
                            style={{ width: '100%' }}
                            placeholder="-110, +150"
                            onChange={(value) => {
                              const stake = betForm.getFieldValue('stake');
                              if (stake && value && typeof value === 'number') {
                                setCalculatedPayout(calculatePayout(stake, value));
                              }
                            }}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="stake"
                          label="Stake ($)"
                          rules={[{ required: true, message: 'Please enter stake' }]}
                        >
                          <InputNumber
                            style={{ width: '100%' }}
                            min={0}
                            step={10}
                            onChange={(value) => {
                              const odds = betForm.getFieldValue('odds');
                              if (odds && value) {
                                setCalculatedPayout(calculatePayout(value, odds));
                              }
                            }}
                          />
                        </Form.Item>
                      </Col>
                    </Row>

                    {calculatedPayout > 0 && (
                      <Text type="secondary">
                        Potential Payout: ${calculatedPayout.toFixed(2)} (Profit: $
                        {(calculatedPayout - (betForm.getFieldValue('stake') || 0)).toFixed(2)})
                      </Text>
                    )}

                    <Form.Item name="gameTime" label="Game Time (Optional)">
                      <Input type="datetime-local" />
                    </Form.Item>
                  </>
                ) : (
                  <>
                    <Divider>Add Parlay Legs</Divider>

                    <Form.Item name="parlayGame" label="Game">
                      <Input placeholder="e.g., Duke @ UNC" />
                    </Form.Item>

                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item name="parlayBetType" label="Bet Type">
                          <Select placeholder="Select type">
                            <Option value="moneyline">Moneyline</Option>
                            <Option value="spread">Spread</Option>
                            <Option value="overUnder">Over/Under</Option>
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="parlayOdds" label="Odds">
                          <InputNumber style={{ width: '100%' }} placeholder="-110" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Form.Item name="parlayPick" label="Pick">
                      <Input placeholder="e.g., Duke -5.5" />
                    </Form.Item>

                    <Button
                      type="dashed"
                      onClick={handleAddParlayLeg}
                      icon={<PlusOutlined />}
                      block
                      style={{ marginBottom: 16 }}
                    >
                      Add Leg
                    </Button>

                    {parlayLegs.length > 0 && (
                      <>
                        <Title level={5}>Parlay Legs ({parlayLegs.length})</Title>
                        {/* eslint-disable react/no-array-index-key */}
                        {parlayLegs.map((leg, index) => (
                          <Card
                            key={`leg-${leg.game}-${leg.pick}-${index}`}
                            size="small"
                            style={{ marginBottom: 8 }}
                            extra={
                              <Button
                                size="small"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => handleRemoveParlayLeg(index)}
                              />
                            }
                          >
                            <Text>
                              {leg.game} - {leg.betType}: {leg.pick} ({leg.odds > 0 ? '+' : ''}
                              {leg.odds})
                            </Text>
                          </Card>
                        ))}
                        {/* eslint-enable react/no-array-index-key */}
                      </>
                    )}

                    <Form.Item
                      name="totalOdds"
                      label="Combined Odds"
                      rules={[{ required: true, message: 'Add legs to calculate odds' }]}
                    >
                      <InputNumber style={{ width: '100%' }} disabled />
                    </Form.Item>

                    <Form.Item
                      name="stake"
                      label="Stake ($)"
                      rules={[{ required: true, message: 'Please enter stake' }]}
                    >
                      <InputNumber
                        style={{ width: '100%' }}
                        min={0}
                        step={10}
                        onChange={(value) => {
                          const odds = betForm.getFieldValue('totalOdds');
                          if (odds && value) {
                            setCalculatedPayout(calculatePayout(value, odds));
                          }
                        }}
                      />
                    </Form.Item>

                    {calculatedPayout > 0 && (
                      <Text type="secondary">
                        Potential Payout: ${calculatedPayout.toFixed(2)} (Profit: $
                        {(calculatedPayout - (betForm.getFieldValue('stake') || 0)).toFixed(2)})
                      </Text>
                    )}
                  </>
                )
              }
            </Form.Item>

            <Form.Item name="notes" label="Notes (Optional)">
              <TextArea rows={2} placeholder="Any additional notes..." />
            </Form.Item>
          </Form>
        </Modal>

        {/* Edit Bet Modal */}
        <Modal
          title="Edit Bet"
          open={editModalVisible}
          onOk={handleSubmitEdit}
          onCancel={() => {
            setEditModalVisible(false);
            setSelectedBet(null);
            setEditParlayLegs([]);
            editForm.resetFields();
          }}
          width={700}
          okText="Update Bet"
        >
          <Form form={editForm} layout="vertical" initialValues={{ betType: 'single' }}>
            <Form.Item name="betType" label="Bet Type">
              <Radio.Group disabled>
                <Radio value="single">Single Bet</Radio>
                <Radio value="parlay">Parlay</Radio>
              </Radio.Group>
            </Form.Item>

            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) =>
                prevValues.betType !== currentValues.betType
              }
            >
              {({ getFieldValue }) =>
                getFieldValue('betType') === 'single' ? (
                  <>
                    <Form.Item
                      name="game"
                      label="Game"
                      rules={[{ required: true, message: 'Please enter game' }]}
                    >
                      <Input placeholder="Team A vs Team B" />
                    </Form.Item>

                    <Form.Item
                      name="gameTime"
                      label="Game Time"
                      rules={[{ required: true, message: 'Please enter game time' }]}
                    >
                      <Input type="datetime-local" />
                    </Form.Item>

                    <Form.Item
                      name="type"
                      label="Bet Type"
                      rules={[{ required: true, message: 'Please select bet type' }]}
                    >
                      <Select>
                        <Option value="moneyline">Moneyline</Option>
                        <Option value="spread">Spread</Option>
                        <Option value="total">Total (Over/Under)</Option>
                        <Option value="prop">Prop Bet</Option>
                      </Select>
                    </Form.Item>

                    <Form.Item
                      name="pick"
                      label="Pick"
                      rules={[{ required: true, message: 'Please enter your pick' }]}
                    >
                      <Input placeholder="e.g., Team A -3.5, Over 220.5" />
                    </Form.Item>

                    <Form.Item
                      name="odds"
                      label="Odds (American)"
                      rules={[{ required: true, message: 'Please enter odds' }]}
                    >
                      <InputNumber
                        style={{ width: '100%' }}
                        placeholder="-110"
                        onChange={(value) => {
                          const stake = editForm.getFieldValue('stake');
                          if (typeof value === 'number' && stake) {
                            setEditCalculatedPayout(calculatePayout(stake, value));
                          }
                        }}
                      />
                    </Form.Item>

                    <Form.Item
                      name="stake"
                      label="Stake ($)"
                      rules={[{ required: true, message: 'Please enter stake' }]}
                    >
                      <InputNumber
                        style={{ width: '100%' }}
                        min={0}
                        step={10}
                        onChange={(value) => {
                          const odds = editForm.getFieldValue('odds');
                          if (odds && value) {
                            setEditCalculatedPayout(calculatePayout(value, odds));
                          }
                        }}
                      />
                    </Form.Item>

                    {editCalculatedPayout > 0 && (
                      <Text type="secondary">
                        Potential Payout: ${editCalculatedPayout.toFixed(2)} (Profit: $
                        {(editCalculatedPayout - (editForm.getFieldValue('stake') || 0)).toFixed(2)}
                        )
                      </Text>
                    )}
                  </>
                ) : (
                  <>
                    <Title level={5}>Parlay Legs ({editParlayLegs.length})</Title>
                    {/* eslint-disable react/no-array-index-key */}
                    {editParlayLegs.map((leg, index) => (
                      <Card
                        key={`edit-leg-${leg.game}-${leg.pick}-${index}`}
                        size="small"
                        style={{ marginBottom: 8 }}
                        extra={
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => {
                              const newLegs = editParlayLegs.filter((_, i) => i !== index);
                              setEditParlayLegs(newLegs);
                              if (newLegs.length > 0) {
                                const combinedOdds = calculateParlayOdds(newLegs);
                                editForm.setFieldsValue({ totalOdds: combinedOdds });
                                const stake = editForm.getFieldValue('stake');
                                if (stake) {
                                  setEditCalculatedPayout(calculatePayout(stake, combinedOdds));
                                }
                              } else {
                                editForm.setFieldsValue({ totalOdds: undefined });
                                setEditCalculatedPayout(0);
                              }
                            }}
                          />
                        }
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <div style={{ flex: 1 }}>
                            <Text>
                              {leg.game} - {leg.betType}: {leg.pick}
                            </Text>
                          </div>
                          <div style={{ marginLeft: 16 }}>
                            <InputNumber
                              value={leg.odds}
                              placeholder="Odds"
                              style={{ width: 120 }}
                              onChange={(value) => {
                                if (value) {
                                  const newLegs = [...editParlayLegs];
                                  newLegs[index] = { ...leg, odds: value };
                                  setEditParlayLegs(newLegs);
                                  const combinedOdds = calculateParlayOdds(newLegs);
                                  editForm.setFieldsValue({ totalOdds: combinedOdds });
                                  const stake = editForm.getFieldValue('stake');
                                  if (stake) {
                                    setEditCalculatedPayout(calculatePayout(stake, combinedOdds));
                                  }
                                }
                              }}
                            />
                          </div>
                        </div>
                      </Card>
                    ))}
                    {/* eslint-enable react/no-array-index-key */}

                    <Form.Item
                      name="totalOdds"
                      label="Combined Odds"
                      rules={[{ required: true, message: 'Add legs to calculate odds' }]}
                    >
                      <InputNumber style={{ width: '100%' }} disabled />
                    </Form.Item>

                    <Form.Item
                      name="stake"
                      label="Stake ($)"
                      rules={[{ required: true, message: 'Please enter stake' }]}
                    >
                      <InputNumber
                        style={{ width: '100%' }}
                        min={0}
                        step={10}
                        onChange={(value) => {
                          const odds = editForm.getFieldValue('totalOdds');
                          if (odds && value) {
                            setEditCalculatedPayout(calculatePayout(value, odds));
                          }
                        }}
                      />
                    </Form.Item>

                    {editCalculatedPayout > 0 && (
                      <Text type="secondary">
                        Potential Payout: ${editCalculatedPayout.toFixed(2)} (Profit: $
                        {(editCalculatedPayout - (editForm.getFieldValue('stake') || 0)).toFixed(2)}
                        )
                      </Text>
                    )}
                  </>
                )
              }
            </Form.Item>
          </Form>
        </Modal>

        {/* Settle Bet Modal */}
        <Modal
          title="Settle Bet"
          open={settleModalVisible}
          onOk={handleSubmitSettle}
          onCancel={() => setSettleModalVisible(false)}
          okText="Settle"
        >
          {selectedBet && (
            <Form form={settleForm} layout="vertical">
              {selectedBet.type === 'single' ? (
                <>
                  <Title level={5}>{(selectedBet as SingleBet).game}</Title>
                  <Text>
                    Pick: {(selectedBet as SingleBet).pick} ({selectedBet.stake} @{' '}
                    {selectedBet.odds})
                  </Text>

                  <Form.Item
                    name="result"
                    label="Result"
                    rules={[{ required: true, message: 'Please select result' }]}
                    style={{ marginTop: 16 }}
                  >
                    <Radio.Group>
                      <Radio value="won">Won</Radio>
                      <Radio value="lost">Lost</Radio>
                      <Radio value="push">Push</Radio>
                    </Radio.Group>
                  </Form.Item>

                  <Form.Item name="finalScore" label="Final Score (Optional)">
                    <Input placeholder="e.g., 85-78" />
                  </Form.Item>
                </>
              ) : (
                <>
                  <Title level={5}>{(selectedBet as ParlayBet).legs.length}-Leg Parlay</Title>
                  {/* eslint-disable react/no-array-index-key */}
                  {(selectedBet as ParlayBet).legs.map((leg, index) => (
                    <Form.Item
                      key={`settle-leg-${leg.game}-${leg.pick}-${index}`}
                      name={`leg_${index}`}
                      label={`${leg.game}: ${leg.pick}`}
                      rules={[{ required: true, message: 'Please select result' }]}
                    >
                      <Radio.Group>
                        <Radio value="won">Won</Radio>
                        <Radio value="lost">Lost</Radio>
                      </Radio.Group>
                    </Form.Item>
                  ))}
                  {/* eslint-enable react/no-array-index-key */}
                </>
              )}
            </Form>
          )}
        </Modal>
      </div>
    </>
  );
};

export default BetTrackerPage;
