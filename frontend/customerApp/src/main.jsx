import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AppProvider } from "./context/AppContext";
import { RestaurantProvider } from "./context/RestaurantContext";
import "./styles.css";
import "./modern.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <RestaurantProvider>
        <AppProvider>
          <App />
        </AppProvider>
      </RestaurantProvider>
    </BrowserRouter>
  </React.StrictMode>
);
