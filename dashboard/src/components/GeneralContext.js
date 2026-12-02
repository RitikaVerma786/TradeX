import React, { useState } from "react";

import BuyActionWindow from "./BuyActionWindow";
import StockHistoryChart from "./StockHistoryChart";

const GeneralContext = React.createContext({
  openBuyWindow: (uid, mode = "BUY", stock = null) => {},
  closeBuyWindow: () => {},
  openChartWindow: (symbol, stock = null) => {},
  closeChartWindow: () => {},
  selectedChartSymbol: "",
  isChartOpen: false,
});

export const GeneralContextProvider = (props) => {
  const [isBuyWindowOpen, setIsBuyWindowOpen] = useState(false);
  const [selectedStockUID, setSelectedStockUID] = useState("");
  const [selectedBuyStock, setSelectedBuyStock] = useState(null);
  const [orderMode, setOrderMode] = useState("BUY");

  const [isChartOpen, setIsChartOpen] = useState(false);
  const [selectedChartSymbol, setSelectedChartSymbol] = useState("");
  const [selectedChartStock, setSelectedChartStock] = useState(null);

  const handleOpenBuyWindow = (uid, mode = "BUY", stock = null) => {
    setIsBuyWindowOpen(true);
    setSelectedStockUID(uid);
    setSelectedBuyStock(stock);
    setOrderMode(mode);
  };

  const handleCloseBuyWindow = () => {
    setIsBuyWindowOpen(false);
    setSelectedStockUID("");
    setSelectedBuyStock(null);
    setOrderMode("BUY");
  };

  const handleOpenChartWindow = (symbol, stock = null) => {
    setSelectedChartSymbol(symbol);
    setSelectedChartStock(stock);
    setIsChartOpen(true);
  };

  const handleCloseChartWindow = () => {
    setIsChartOpen(false);
    setSelectedChartSymbol("");
    setSelectedChartStock(null);
  };

  return (
    <GeneralContext.Provider
      value={{
        openBuyWindow: handleOpenBuyWindow,
        closeBuyWindow: handleCloseBuyWindow,
        openChartWindow: handleOpenChartWindow,
        closeChartWindow: handleCloseChartWindow,
        selectedChartSymbol,
        isChartOpen,
      }}
    >
      {props.children}
      {isBuyWindowOpen && (
        <BuyActionWindow
          uid={selectedStockUID}
          mode={orderMode}
          stockData={selectedBuyStock}
        />
      )}
      {isChartOpen && (
        <StockHistoryChart
          symbol={selectedChartSymbol}
          stockData={selectedChartStock}
          onClose={handleCloseChartWindow}
        />
      )}
    </GeneralContext.Provider>
  );
};

export default GeneralContext;
