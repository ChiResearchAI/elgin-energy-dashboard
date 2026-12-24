# MTC energy dashboard demo

An interactive demonstration by ChiResearch Technologies, LLC for Elgin Community College RFP 01-27. Not an ECC website, and not connected to any ECC system.

Open `index.html` in a browser. It is one file and needs no server, sign-in, license or internet connection.

**Real:** daily temperatures, wind, precipitation and degree days, from NOAA's Global Historical Climatology Network Daily, version 3 (Elgin USC00112736, DuPage Airport USW00094892, O'Hare USW00094846).

**Synthetic:** every meter reading, rate and bill. The made-up building has the meter counts in Addendum 1.

## Rebuild and check
`source/` holds the page, style, script, build and test files. To rebuild, copy its contents to a folder named `demo` beside the `code` and `data` folders of the first working example, and unpack the npm package `@fontsource-variable/schibsted-grotesk` into `demo/font`. Then, inside `demo`:

    RAW_DIR=../data/raw python3 build_demo.py
    npm i playwright-core && node test_demo.js

## Limits
- It has no live meter connection, passwords or server database.
- Hourly temperature is estimated from each day's high and low. Relative humidity is not in the weather source.
- Changes a visitor makes last until the page is reloaded.

Typeface: Schibsted Grotesk, SIL Open Font License 1.1.
