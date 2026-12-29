# Editing the portfolio

The website is hosted on Cloudflare Pages. This repository holds its files. Changes committed to the `main` branch are deployed automatically.

## Edit text in GitHub

1. Open `index.html` in the repository and select the pencil icon (Edit this file).
2. Find the text you want to change. Edit the words between the HTML tags; leave the tags in place.
3. Select **Commit changes**, enter a short description and commit directly to `main`.
4. Open the repository's **Actions** tab and wait for **Deploy portfolio to Cloudflare Pages** to finish. Refresh https://www.thestephenojo.com/ to see your change.

The site styles are in `css/style.css`, scripts are in `js/main.js`, and blog pages are in `blog/`. Upload or replace images in `assets/images/`; keep filenames and file paths consistent with the HTML. The blog is switched off for now: its files stay here but are not published. To bring it back, add `blog` to the `cp -R` line in `.github/workflows/deploy.yml`.

Avoid putting passwords or API keys in repository files. If a deployment fails, the **Actions** tab shows its status and logs.
