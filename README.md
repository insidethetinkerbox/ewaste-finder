# Where to recycle e-waste

A postal code search for Singapore's e-waste collection points, by The Tinkerbox.

## Put it online
1. Upload everything in this folder to the repository, keeping the `data` folder as it is.
2. Go to Settings > Pages, choose "Deploy from a branch", then `main` and `/ (root)`.

## Refresh the list
Open `update.html` on the live site and follow the three steps. Then replace `data/collection-points.json` with the file it gives you. Collection drive dates run to June 2027, and past dates hide themselves.

## Where things come from
- Places: NEA's e-waste page, copied on the date in `data/collection-points.json`.
- Postal codes: contains information from OneMap, accessed June 2023 (and earlier for older codes), under the Open Data Licence. Compiled from github.com/faezlatiff/SingaporePostalToLatLong and github.com/xkjyeah/singapore-postal-codes.

## After changing app.js or style.css
Raise the matching `?v=` number in `index.html`. The page uses it to spot updates, so visitors get the new version without a hard refresh.

## Visit counts

`index.html` loads GoatCounter, which counts visits at https://insidethetinkerbox.goatcounter.com. Postal codes and ticks aren't sent to it.
