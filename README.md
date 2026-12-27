# Google Maps Saved List Scraper

A pure JavaScript **Tampermonkey** script to scrape your saved places from Google Maps playlists and export them to a formatted CSV file.

## Features

*   **State-Based Extraction**: Scrapes data directly from Google's internal state (`APP_INITIALIZATION_STATE`) for maximum accuracy (Name, Note, Coordinates).
*   **Dynamic Filename**: file name matches your list: `GoogleMaps_{List Name}_{Date}.csv`.
*   **Excel-Friendly Formatting**:
    *   **Name** column is "Triple Quoted" (`"""Name"""`) so Excel displays it correctly with surrounding quotes.
    *   **Link** column is placed last for better readability.
*   **Data Extracted**: Name, Category, Note, Address, Latitude, Longitude, Google Maps Link.

## Installation

1.  **Install Tampermonkey**: Get the extension for [Chrome](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) or your preferred browser.
2.  **Install Script**: Create a new script in Tampermonkey and paste the contents of `google_maps_scraper.user.js`.
3.  **Save**: Press `Ctrl+S` to save.

## How to Use

1.  Open **Google Maps** in your browser.
2.  Navigate to one of your **Saved Lists** (e.g., "Favorites" or a custom list).
3.  **Scroll Down**: Scroll through the list of places on the left sidebar to ensure all items are loaded into the page state.
4.  Click the **"Download CSV (State)"** button that appears in the bottom-right corner.
5.  The CSV file will download automatically.

## CSV Structure

The output CSV uses the following column order:
1.  **Name** (Display format: `"Name"`)
2.  **Category**
3.  **Note**
4.  **Address**
5.  **Latitude**
6.  **Longitude**
7.  **Link**

## Troubleshooting

*   **Button not appearing?** Refresh the page and wait a few seconds.
*   **Missing items?** Make sure you scroll down the entire list *before* clicking download. The script only scrapes what has been loaded.

## Support this project

<p align="center"><sub><sub>
  <a href="https://github.com/sponsors/NightMean"><img src="https://raw.githubusercontent.com/NightMean/NightMean/main/assets/sponsors/sponsor-github.png" width="184" height="37" alt="Sponsor NightMean on GitHub"></a>
  <a href="https://www.buymeacoffee.com/nightmean"><img src="https://raw.githubusercontent.com/NightMean/NightMean/main/assets/sponsors/sponsor-buy-me-a-coffee.png" width="132" height="37" alt="Buy me a coffee"></a>
  <a href="https://ko-fi.com/nightmean"><img src="https://raw.githubusercontent.com/NightMean/NightMean/main/assets/sponsors/sponsor-ko-fi.png" width="184" height="37" alt="Support me on Ko-fi"></a>
</sub></sub></p>

## License
MIT
