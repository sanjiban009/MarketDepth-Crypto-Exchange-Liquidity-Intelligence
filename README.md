# MarketDepth | Crypto Exchange Liquidity Intelligence

An interactive portfolio project by Sanjiban Das. It uses a fictional INR spot exchange to show how trading volume can rise while spreads widen, liquidity drops, and orders become more expensive to execute.

<img width="1348" height="926" alt="01-execution-simulator" src="https://github.com/user-attachments/assets/37a3060d-e3c2-4bd2-b97e-7086226c9a25" />


## Explore the dashboard

Open `index.html` in your browser. It runs offline using the included files and needs no API keys or backend.

| View | What to try | Desktop preview |
|---|---|---|
| Execution Simulator | Compare a ₹2 lakh SOL/INR buy in normal and stressed markets. Then switch to ₹10 lakh or select Sell. 
| Exchange Overview | Compare INR markets for the full sample week or one day. 
| Liquidity Monitor | Use the hourly heatmap to identify the widest spreads. 
| Incident Replay | Compare four-hour baseline, spike and recovery windows on 19 November. 

## Explore order-book depth

- **Depth from mid-price** chooses how far from the midpoint to count displayed quotes. Start with 10 bps to see the liquidity nearest the midpoint. Compare it with 25, 50 and 100 bps.
- **Depth side** isolates liquidity available to buyers (asks) or sellers (bids). Select bids + asks to see total displayed depth.
- **Period** and **Time of day** narrow the Overview and Liquidity Monitor to a date and a six-hour IST session. Incident Replay uses fixed four-hour comparison windows.
- **Heatmap metric** switches between quoted spread (bps) and available depth (₹ lakh). Compare the same hour across the two metrics. Cumulative depth by price band shows how much additional liquidity sits farther from the midpoint.
- The simulator fills across the eight displayed levels on the execution side. The depth-band and depth-side controls update its depth comparison.

## Publish on GitHub Pages

1. Extract the ZIP and add its contents to the root of a new GitHub repository, for example `MarketDepth-Crypto-Exchange-Liquidity`. Keep `index.html` beside `assets/`.
2. In the repository's **Settings → Pages**, select **Deploy from a branch**. Choose `main` and `/ (root)`, then save.
3. Open the Pages URL once deployment completes. Check the simulator and screenshots before adding the URL to your portfolio.

## Data and calculation notes

- The sample covers 16–22 November 2026 in IST, with 504 hourly pair snapshots, 8,064 book levels and 6,048 simulated trades. All data is synthetic.
- [Excel dataset](data/MarketDepth_Dataset.xlsx) includes order-book levels and trades. The two [CSV exports](data/) join on Snapshot ID. Run `python3 scripts/generate_data.py` to regenerate the CSVs and browser dataset. The included workbook is a snapshot of those inputs.
- Spread in basis points is the best ask minus best bid, divided by their midpoint and multiplied by 10,000. Depth adds price × quantity across displayed bids and asks within the selected distance of the midpoint, on the selected book side or both sides.
- For a selected benchmark notional, target quantity equals INR notional divided by the snapshot midpoint. The simulator fills against asks for buys and bids for sells in price priority. Side-adjusted slippage compares the volume-weighted fill price with the corresponding midpoint. Cash slippage uses only the quantity filled. Extra slippage cost appears when both orders fill completely.
- Trading volume sums trade notional. The generated trades and hourly order books are linked by snapshot for analysis. This model uses fixed books and excludes fees, latency and order replenishment.
- Dynamic insights use the same filtered calculations as the dashboard.

- ## Screenshots

  <img width="1348" height="926" alt="04-incident-replay" src="https://github.com/user-attachments/assets/2e2720d0-27f9-4fab-a4f5-bb730bb9205b" />
<img width="1348" height="926" alt="03-liquidity-monitor" src="https://github.com/user-attachments/assets/fe937118-eff7-4103-b785-fe09e56c5ad4" />
<img width="1363" height="936" alt="02-exchange-overview" src="https://github.com/user-attachments/assets/1b111bc8-b12c-4ffe-97b6-025ae6624986" />
<img width="1348" height="926" alt="01-execution-simulator" src="https://github.com/user-attachments/assets/d18dffe9-a251-427e-87b7-92cc96534214" />

