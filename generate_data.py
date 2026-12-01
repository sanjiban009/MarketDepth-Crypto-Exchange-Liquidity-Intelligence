"""Generate deterministic fictional order books and trades."""
import csv
import json
import math
import random
from pathlib import Path
from datetime import datetime, timedelta

root = Path(__file__).resolve().parents[1]
rng = random.Random(410)
books, trades = [], []
for day in range(7):
    for hour in range(24):
        stamp = datetime(2026, 11, 16) + timedelta(days=day, hours=hour)
        phase = ('Baseline' if hour < 10 else 'Volatility spike' if hour < 14 else 'Recovery') if day == 3 and 6 <= hour < 18 else 'Routine'
        for i, (pair, price, depth) in enumerate([('BTC/INR', 8350000, 510000), ('ETH/INR', 318000, 385000), ('SOL/INR', 12600, 265000)]):
            key = f'{day}-{hour:02}-{i}'
            mid = round(price * (1 + 0.011*math.sin(hour/5 + day) + rng.uniform(-.004,.004)), 2)
            stress = phase == 'Volatility spike'
            recovery = phase == 'Recovery'
            spread = (4+i*2) * rng.uniform(.8,1.2) * (3.1+i*.55 if stress else 1.1+i*.24 if recovery else 1)
            levels = []
            for side, sign in [('Bid',-1),('Ask',1)]:
                for level in range(1,9):
                    offset = spread/2 + (level-1)*(5+i*2)*(2.05+i*.28 if stress else 1)
                    quote = round(mid*(1+sign*offset/10000), 2)
                    size = round(depth*rng.uniform(.8,1.2)*(1+.12*(level-1))*(.53-i*.105 if stress else .96-i*.13 if recovery else 1)/quote, 8)
                    levels.append([side, level, quote, size])
            books.append(dict(id=key, time=stamp.isoformat(timespec='minutes'), day=day, hour=hour, pair=pair, phase=phase, levels=levels))
            for n in range(12):
                side = 'Buy' if rng.random() < (.69 if stress else .51) else 'Sell'
                trade_price = levels[8 if side == 'Buy' else 0][2]
                amount = round(rng.uniform(28000,260000)*(1.7 if stress else 1)*(1-i*.16)/trade_price, 8)
                trades.append([f'{key}-{n:02}',key,(stamp+timedelta(minutes=n*5+2)).isoformat(timespec='minutes'),pair,side,trade_price,amount,round(trade_price*amount,2)])

def write_csv(name, headers, rows):
    with (root/'data'/name).open('w', newline='') as out:
        writer = csv.writer(out)
        writer.writerow(headers)
        writer.writerows(rows)

write_csv('order_book_levels.csv', ['Snapshot ID','Timestamp IST','Pair','Phase','Book side','Level','Price INR','Quantity'], ([b['id'],b['time'],b['pair'],b['phase'],*level] for b in books for level in b['levels']))
write_csv('trades.csv', ['Trade ID','Snapshot ID','Timestamp IST','Pair','Trade side','Price INR','Quantity','Trade value INR'],trades)
volumes = {}
for _,key,*_,value in trades:
    volumes[key] = volumes.get(key,0) + value
for book in books:
    book['volume'] = round(volumes[book['id']],2)
(root/'assets'/'market-data.js').write_text('window.marketData = '+json.dumps(books,separators=(',',':'))+';\n')
