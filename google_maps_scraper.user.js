// ==UserScript==
// @name         Google Maps Bookmark Scraper
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  Scrape Google Maps saved places - State Extraction (Name, Note, Coords)
// @author       Antigravity
// @match        https://www.google.com/maps/*
// @match        https://maps.google.com/*
// @grant        GM_download
// ==/UserScript==

(function () {
    'use strict';

    // --- WRAPPER (Tampermonkey Context) ---

    // 1. Inject the Scraper Logic into the Page Context
    function injectScraper() {
        const script = document.createElement('script');
        script.textContent = `(${injectedScraper.toString()})();`;
        document.body.appendChild(script);
    }

    // 2. Listen for Data from the Injected Script
    window.addEventListener('GM_Scraper_Done', function (e) {
        const { csv, filename } = e.detail;
        console.log('Google Maps Scraper: Received data, initiating download...', filename);
        downloadCSV(csv, filename);
    });

    // 3. Download Logic
    function downloadCSV(csvContent, filename) {
        const BOM = '\uFEFF';
        const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        if (typeof GM_download === 'function') {
            GM_download({
                url: url,
                name: filename,
                saveAs: false,
                onload: () => URL.revokeObjectURL(url),
                onerror: (err) => {
                    console.error('GM_download failed:', err);
                    URL.revokeObjectURL(url);
                    alert('Download failed. Check script permissions.');
                }
            });
        } else {
            console.warn('GM_download not found, falling back.');
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    }

    setTimeout(injectScraper, 1500);
    console.log('Google Maps Scraper V1.0.0 (Wrapper) loaded.');


    // --- INJECTED PAYLOAD (Page Context) ---
    function injectedScraper() {

        function debugLog(msg, data) {
            console.log(`%c[GM Scraper] ${msg}`, 'color: #0ff; font-weight: bold;', data || '');
        }

        // --- CORE LOGIC: STATE EXTRACTION ---

        function findAllPlacesInState() {
            if (!window.APP_INITIALIZATION_STATE) {
                console.error('CRITICAL: window.APP_INITIALIZATION_STATE is undefined!');
                return [];
            }

            debugLog('Scanning state for places (Relaxed Search)...');
            const places = [];
            const visited = new Set();
            let scannedCount = 0;

            // Recursive Scanner
            function scan(obj) {
                if (!obj) return;
                if (visited.has(obj)) return;
                if (typeof obj === 'object') visited.add(obj); // set.add only works on objects
                scannedCount++;

                // 1. Check for Serialized JSON Strings (The missing link!)
                if (typeof obj === 'string') {
                    if (obj.startsWith(')]}\'')) {
                        try {
                            const json = JSON.parse(obj.substring(4));
                            scan(json);
                        } catch (e) { }
                    } else if (obj.startsWith('[[')) {
                        try {
                            const json = JSON.parse(obj);
                            scan(json);
                        } catch (e) { }
                    }
                    return;
                }

                if (Array.isArray(obj)) {
                    // Heuristic for a "Place" item:
                    // Relaxed: [?, [Details], "Name", ...]
                    // Index 2 = Name (String)
                    // Index 1 = Details (Array)

                    if (obj.length >= 3 && typeof obj[2] === 'string') {
                        const details = obj[1];
                        if (Array.isArray(details) && details.length >= 2) {
                            // Found a potential place!
                            places.push(obj);
                            // Don't return here, in case this array actually contains more interesting things 
                            // (though unlikely for a place record, but safety first)
                        }
                    }

                    // Continue scanning array elements
                    for (const item of obj) {
                        scan(item);
                    }
                } else if (typeof obj === 'object') {
                    // Scan object values
                    Object.keys(obj).forEach(key => {
                        scan(obj[key]);
                    });
                }
            }

            scan(window.APP_INITIALIZATION_STATE);
            debugLog(`Scanned ${scannedCount} objects. Found ${places.length} potential places.`);
            return places;
        }

        // --- DOM HELPER ---
        function getDomMap() {
            const map = new Map();
            const items = document.querySelectorAll('div[role="article"], button.SMP2wb');

            items.forEach(item => {
                // Name
                let name = '';
                const nameEl = item.querySelector('div.fontHeadlineSmall') || item.querySelector('div.fontTitleLarge');
                if (nameEl) name = nameEl.innerText.trim();

                // Category
                let category = '';
                const catEl = item.querySelector('div.fontBodyMedium');
                if (catEl) {
                    const spans = Array.from(catEl.querySelectorAll('span'));
                    if (spans.length > 0) {
                        try {
                            const lastSpan = spans[spans.length - 1];
                            const text = lastSpan.innerText;
                            // Clean up text like " · Restaurant"
                            category = text.replace(/^[\s\S]*·\s*/, '').trim();
                        } catch (e) { }
                    }
                }

                if (name) {
                    map.set(name.toLowerCase(), { category });
                }
            });
            return map;
        }

        // Expose debug tool
        window.debugState = function () {
            const items = findAllPlacesInState();
            console.log('Debug State Candidates:', items);
            if (items.length > 0) {
                // No longer parsing here, just showing raw item
                console.log('Example Raw Item:', items[0]);
            } else {
                console.warn('No items found. Try scrolling the list?');
            }
        };

        async function scrapeAndExport() {
            // 0. DOM Map for Fallback/Category
            const domMap = getDomMap();
            debugLog(`Indexed ${domMap.size} visible DOM items for Category matching.`);

            // 1. Find Data
            const rawItems = findAllPlacesInState();

            if (rawItems.length === 0) {
                alert('No saved places found in the active state. Try scrolling the list to load data, or refresh the page.');
                return;
            }

            // 2. Parse Data
            const data = rawItems.map(item => {
                // Name
                const name = item[2] || 'Unknown';

                // Note
                let note = (typeof item[3] === 'string') ? item[3] : '';
                if (note) note = note.replace(/\n/g, ' ');

                // Details
                const details = item[1] || [];

                // Coords
                let lat = '', lng = '';
                if (details.length > 5 && Array.isArray(details[5]) && details[5].length >= 4) {
                    lat = details[5][2];
                    lng = details[5][3];
                }

                // Address
                let address = '';
                if (details.length > 4 && typeof details[4] === 'string' && details[4]) {
                    address = details[4];
                } else if (details.length > 2 && typeof details[2] === 'string' && details[2]) {
                    address = details[2];
                }

                // Category
                let category = '';
                const domMatch = domMap.get(name.toLowerCase());
                if (domMatch) category = domMatch.category;

                // Link
                let link = '';
                if (lat && lng) {
                    link = `https://www.google.com/maps/search/${lat},${lng}`;
                } else {
                    link = `https://www.google.com/maps/search/${encodeURIComponent(name)}`;
                }

                return {
                    Name: name,
                    Category: category,
                    Note: note,
                    Address: address,
                    Latitude: lat,
                    Longitude: lng,
                    Link: link
                };
            });

            // Deduplicate
            const uniqueData = [];
            const seen = new Set();
            data.forEach(item => {
                const key = `${item.Name}|${item.Latitude}|${item.Longitude}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    uniqueData.push(item);
                }
            });

            console.table(uniqueData.slice(0, 10)); // Show preview
            debugLog(`Exporting ${uniqueData.length} unique items.`);

            // 3. Generate CSV
            // Manual Header Construction
            const headers = ['Name', 'Category', 'Note', 'Address', 'Latitude', 'Longitude', 'Link'];

            // HYBRID VISUAL QUOTING: Name -> Triple Quoted, Others -> Standard Quoted
            const quotedHeaders = headers.map((h, index) => {
                if (index === 0) return `"""${h}"""`;
                return `"${h}"`;
            });

            const csvRows = [quotedHeaders.join(',')];

            uniqueData.forEach(row => {
                const fields = [
                    row.Name,       // Index 0: Triple Quoted
                    row.Category,
                    row.Note,
                    row.Address,
                    row.Latitude,
                    row.Longitude,
                    row.Link
                ];

                const quotedFields = fields.map((val, index) => {
                    const s = String(val || '');

                    if (index === 0) {
                        // TRIPLE QUOTE for Name
                        const wrapped = `"${s}"`;
                        const escaped = wrapped.replace(/"/g, '""');
                        return `"${escaped}"`;
                    } else {
                        // STANDARD QUOTE for others
                        const escaped = s.replace(/"/g, '""');
                        return `"${escaped}"`;
                    }
                });

                const line = quotedFields.join(',');
                csvRows.push(line);
            });

            const csv = csvRows.join('\n');

            // 4. Filename Generation
            const dateStr = new Date().toISOString().slice(0, 10);
            let listName = 'Saved_Places';

            try {
                // Try to get the list name from the H1 header
                const h1 = document.querySelector('h1');
                if (h1) {
                    listName = h1.innerText.trim();
                } else {
                    // Fallback to document title (remove " - Google Maps")
                    listName = document.title.replace(/ – .*/, '').replace(/ - .*/, '').trim();
                }
            } catch (e) {
                console.warn('Could not detect list name, using default.');
            }

            // Sanitize filename
            const cleanListName = listName.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');
            const filename = `GoogleMaps_${cleanListName}_${dateStr}.csv`;

            window.lastScrapeData = uniqueData;
            window.dispatchEvent(new CustomEvent('GM_Scraper_Done', { detail: { csv, filename } }));
        }

        function addBtn() {
            if (document.getElementById('gm-scraper-btn')) return;
            const btn = document.createElement('button');
            btn.id = 'gm-scraper-btn';
            btn.innerText = 'Download CSV (State)';
            Object.assign(btn.style, {
                position: 'fixed', bottom: '30px', right: '30px', zIndex: 9999,
                padding: '12px 24px', backgroundColor: '#1a73e8', color: 'white',
                border: 'none', borderRadius: '24px', boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                fontWeight: 'bold', cursor: 'pointer', fontSize: '14px',
                fontFamily: 'Google Sans, Roboto, Arial, sans-serif'
            });

            btn.onmouseover = () => btn.style.backgroundColor = '#1558b0';
            btn.onmouseout = () => btn.style.backgroundColor = '#1a73e8';

            btn.onclick = () => {
                btn.innerText = 'Scanning...';
                btn.disabled = true;
                setTimeout(() => {
                    scrapeAndExport().finally(() => {
                        btn.innerText = 'Download CSV (State)';
                        btn.disabled = false;
                    });
                }, 100);
            };
            document.body.appendChild(btn);
        }

        setTimeout(addBtn, 2000);
        console.log('Google Maps Scraper (Payload) Ready.');
    }

})();
