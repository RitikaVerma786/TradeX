import React from "react";
import Menu from "./Menu";

const TopBar = () => {
  return (
    <div className="topbar-container">
      <div className="indices-container">
        <div className="nifty">
          <p className="index">NIFTY 50</p>
          <p className="index-points">24,180.80</p>
          <span className="percent-badge up">+0.45%</span>
        </div>
        <div className="sensex">
          <p className="index">SENSEX</p>
          <p className="index-points">79,402.30</p>
          <span className="percent-badge up">+0.52%</span>
        </div>
      </div>

      <Menu />
    </div>
  );
};

export default TopBar;
