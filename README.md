# Rent or Buy

Find the price and the length of stay at which buying a home catches up with renting it. See whether the purchase would still leave enough cash for your reserve.

[Open the calculator](https://jtcorthorn.github.io/rent-or-buy/) · [Download the HTML](https://github.com/jtcorthorn/rent-or-buy/releases/download/v1.0.0/Rent-or-Buy.html) · [Download v1.0.0 ZIP](https://github.com/jtcorthorn/rent-or-buy/releases/download/v1.0.0/rent-or-buy-v1.0.0.zip) · [More projects](https://jtcorthorn.github.io/)

## Two minutes with the calculator

1. Download [Rent-or-Buy.html](https://github.com/jtcorthorn/rent-or-buy/releases/download/v1.0.0/Rent-or-Buy.html) or extract the ZIP and open its `index.html`. Open either file in a current browser with JavaScript enabled. No account, server, installation or internet connection is needed.
2. In the fictional USD example, renting leaves **$11,719 more after five years**. Move the slider to ten years. Buying now leaves **$42,974 more**. The first change in the lead occurs in month 76.
3. Enter a purchase price and the monthly rent for a similar home. Set the down payment and loan rate. Under **All assumptions**, replace the example savings, monthly budget, reserve and current rent before checking affordability.
4. Open **What if you wait?** to compare staying, moving to a rental, buying today and waiting up to two years. Each path ends on the same date.

The download button creates a fresh offline calculator with the fictional example. **Save inputs** writes your scenario to a separate readable JSON file. **Load inputs** opens a compatible file. **Monthly figures** exports the buy-today comparison as CSV with a row for today and each month through exit. Keep personal exports private.

## Reproduce the result from source

Use Node.js 20 or newer, with no packages to install. From the extracted project directory run

```sh
node model.js examples/starter.json
node --test tests/model.test.js
```

The first command prints

```text
Rent or Buy | USD | 5 years
Cash at closing: 112,500 | First month owning: 3,141
Rent: 287,462 | Buy: 275,742 | Stay: 307,092
Buy minus rent: -11,719
First month at or above rent: 76
Break-even price: 444,990 | Annual price growth needed: 3.70%
```

Try `node model.js examples/equal-principal.json`. Buying leads by EUR 75,784, yet the cash reserve falls below target. A malformed scenario such as `{"price":-1,"rent":1200}` must fail with an input error and a nonzero exit code.

Copy a fixture and edit its numbers. Use one currency throughout. Changing the currency label never converts amounts. All percentages are in percentage points. An omitted key takes the fictional default. The browser loader requires at least `price` and `rent`.

Developers can import the same calculation used on the page.

```js
const Housing = require('./model.js')
const sample = require('./examples/starter.json')
const view = Housing.compare({ ...sample, years: 10 })
console.log(Math.round(view.result.last.difference)) // 42974
const delayed = Housing.run({ ...sample, years: 10 }, 12)
console.log(delayed.rows[12].closing) // cash paid after waiting one year
```

Edit `model.js` and the files in `src/`, then run `node build.js` and `node --test tests/model.test.js`. The build inlines the model, interface, original SVG and styles into `index.html`. It requires no network access.

## Method

- Each path starts with the same savings and monthly housing budget. Unspent money is invested at the chosen after-tax return. A larger common budget changes the balances and cash risk equally, leaving the economic comparison unchanged.
- On day zero the buyer pays the down payment, purchase costs and initial work. The renter pays a refundable deposit and lease fees. Staying put requires no new deposit.
- A delayed buyer stays at the current rent until the end of the wait. The future purchase price changes at the separate pre-purchase growth rate. The first loan payment comes one month after closing.
- The nominal annual mortgage rate is divided by 12. Choose level payments or equal principal, with one optional rate reset. The model amortizes to zero at maturity and stops charging the payment.
- Investment returns and appreciation use effective annual rates compounded monthly. Rent and operating expenses change annually. Property tax and maintenance start as percentages of the purchase price. Other recurring costs start as monthly amounts. Optional housing support is capped by actual costs and expires on the same calendar date for every path.
- At exit, the owner sells the home and pays selling costs, simplified tax on positive gains and outstanding principal. Net proceeds are added to invested cash. The renter gets the deposit back. The difference is buyer net value minus renter net value.
- The price and growth thresholds solve for a tie at the selected exit. The first break-even month is checked separately through year 30. The lead can change more than once. The chart shows a shorter range for short scenarios and expands with the chosen year.

## Limits and credits

These are fictional simulations. Negative balances are funding gaps carried at the investment return to preserve a like-for-like comparison. Confirm actual underwriting, taxes, rights of ownership, moving costs and restrictions locally. The tool omits jurisdiction-specific benefits, precise tax bases, vacancy, rental income from ownership, refinancing, stochastic returns and currency conversion. It cannot predict prices or approve a loan.

The implementation uses standard amortization, compound interest and discounted cash-flow arithmetic. The two example households and street illustration were created for this project. All typography uses system fonts. There are no third-party code, data, font or media dependencies. See [the model](model.js) and [the tests](tests/model.test.js) to audit the assumptions.

## License

[MIT](LICENSE). The standalone HTML also includes the license notice.
