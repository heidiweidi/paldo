// Indicators loaded on every TradingView chart. Stochastic RSI and MACD get their own panes;
// the last entry is the public "BTM - Price Action Toolkit" script. Module-scope constant so a chart
// isn't re-mounted every render.
export const CHART_STUDIES = [
  "StochasticRSI@tv-basicstudies",
  "MACD@tv-basicstudies",
  "PUB;2c5856897503408a807a426624fe4a0e",
];
