# Count the cakes

> **Which of 45 kitchens should you check today?** A simple score leaves 5 kitchens with wrong numbers. Taking turns leaves 9.

A dessert brand has 45 kitchens. Each one reports its sales, waste and evening count, and sometimes those numbers stop being true. One person can visit two kitchens a day to check. This project simulates a year and asks which kitchens they should visit.

You can also do the job yourself. Choose three kitchens in a 3D city at night, walk in, count the cakes, check the waste tray and the evening counts, and decide what is wrong.

**[Start the night](https://harshpaswanpro.github.io/count-the-cakes/)**

![A pastry kitchen at night with a glass cake fridge, two ovens, and a steel table with a tablet.](assets/kitchen.jpg)

![The glass fridge from close up, with four shelves of cakes to count.](assets/fridge.jpg)

## What it found

Average of 20 simulated years, two visits a day:

| How to choose | Kitchens with wrong numbers, out of 45 | Days until a problem is found |
|---|---|---|
| Take turns | 9.1 | 15 |
| Go where most orders are cancelled | 16.5 | 24 |
| Use a score from four signs | 5.4 | 8 |

- **The score left 40% fewer kitchens with wrong numbers** than taking turns. Taking turns would need four visits a day to match it.
- **Chasing cancelled orders was worse than taking turns.** It finds wrong stock fast, but it hardly ever sees waste that is not written down or counts that are guessed.
- **The result held when I changed the assumptions.** With much weaker signs the score still won, 7.5 against 9.1.

![Kitchens with wrong numbers, by visits a day and way to choose](assets/visits.png)

## The mistake I had to fix

My first score was far worse than taking turns: 31 of 45 kitchens had wrong numbers. In the training year, visits to a kitchen were always about 22 days apart. So the model could not learn the effect of a shorter or longer gap, and it guessed badly. It kept going back to the same kitchens.

I removed that part and added a plain rule: the chance of a problem grows with each day since the last visit. A test keeps the old version as a warning.

## How it works

- `src/count/model.py` simulates three problems: stock in the system is wrong, waste is not written down, and evening counts are guessed. Each one changes a different number in the daily report.
- The score is a logistic regression on cancelled orders, waste written down and counts that end in 0 or 5, plus the rule for days since the last visit. It is trained on one year of visits made in turn, using only what those visits found.
- It is tested on 20 other years. Kitchens differ in size and habits, so an honest kitchen can also look odd.
- `web/model.js` runs the same model in the browser. A test checks that it matches Python.
- `web/kitchen.js`, `web/cakes.js` and `web/city.js` build the 3D places with three.js. Every texture and cake is made in code, with no downloaded models.

```
pip install -e ".[dev]"
python -m count        # a few minutes; writes reports/, assets/visits.png and web/data.json
pytest -q
npm install && npm run build
```

![The city at the end of the night. Red cakes mark kitchens with wrong numbers.](assets/city.jpg)

## Limits

Everything is made up (`config.yml`): the city, the kitchens, how often numbers go wrong and how strong the signs are. I had no company data, so the results compare ways to choose and do not describe any real brand.

The model leaves out travel time between kitchens, staff who change their habits once they know the score, and phone or camera checks.

A practice project by Harsh Paswan. Not connected to any company.

**[See all my projects](https://harshpaswanpro.github.io/)** in one room.
