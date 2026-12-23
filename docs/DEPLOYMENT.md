# Deployment

The site runs on Vercel, or as one Node 22 process on your own server. The build picks the right one by itself.

## Vercel

1. In Vercel choose Add New, Project, and import the GitHub repository. The framework (Astro) and the region (Mumbai) are already set. If the site is in a subfolder of the repository, set it as the Root Directory.
2. Press Deploy. No environment variable is needed.

Without a database the whole public site works from `scripts/data`, forms hand the visitor over to WhatsApp, and `/admin` says it is not connected.

### Connecting MongoDB later: one key

1. Create a MongoDB Atlas cluster and a user for one database. Under Network Access allow `0.0.0.0/0`, because Vercel has no fixed address.
2. In Vercel, Settings, Environment Variables, add `MONGODB_URI` with the database name in it (`...mongodb.net/maalaxmi`). Redeploy.
3. Open the site once. An empty database fills itself with the site content; one that has content is left alone.
4. Create the first admin from your computer: `MONGODB_URI="..." npm run create-admin`.

Remove the key and redeploy to go back to running without a database.

Also good to know:

- `SITE_URL` is only needed with your own domain: set `https://your-domain.example` and redeploy.
- Uploads are kept in MongoDB, because Vercel has no lasting disk. Photos are shrunk in the browser first. Clips can be 4 MB at most: put longer ones on YouTube and paste the link.
- For email alerts add the SMTP variables described below.

# Your own server

Use a server or container with a disk that survives deploys.

## First deploy

1. Create the database (MongoDB Atlas or your own server) with a user that can read and write only this database.
2. Set the environment. `npm start` reads `.env`, or set the variables in your host.

   ```sh
   NODE_ENV=production
   SITE_URL=https://your-domain.example   # exact public address: links, cookies and origin checks depend on it
   MONGODB_URI=mongodb+srv://...
   UPLOAD_DIR=/var/lib/maa-laxmi/uploads  # outside the release folder
   TRUST_PROXY=1                          # only behind your own reverse proxy
   HOST=127.0.0.1
   PORT=4324
   ```

3. Build and fill the database:

   ```sh
   npm ci
   npm run build            # SITE_URL must be set here too
   npm run seed
   npm run create-admin
   npm start                # under systemd, pm2 or a container
   ```

## Reverse proxy

End HTTPS at the proxy and send requests to port 4324. The proxy must overwrite `X-Forwarded-For`, or visitors can dodge the rate limits. Allow 60 MB bodies for clips. Turn on compression: the Node server sends pages, scripts and styles uncompressed, which is slow on phones.

```nginx
gzip on;
gzip_comp_level 5;
gzip_min_length 1000;
gzip_proxied any;
gzip_types text/css application/javascript text/javascript application/json image/svg+xml application/xml;

location / {
  proxy_pass http://127.0.0.1:4324;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header X-Forwarded-Proto $scheme;
  client_max_body_size 60m;
  proxy_request_buffering off;
}
```

## Email alerts

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. Alerts go to `NOTIFY_EMAIL`, or to the email in Business settings. Each enquiry shows whether its alert was sent, not set up, or failed. An enquiry is stored even when the email fails.

## After each deploy

- `/`, one activity page and `/admin/login` open.
- A test enquiry appears in the admin and the alert arrives. Mark it cancelled afterwards.
- A photo uploaded in the admin is still there after a restart.

## Backups

Back up both together, every day: the database (`mongodump --uri "$MONGODB_URI"`) and `UPLOAD_DIR`. Try a restore once.

## If something is wrong

| Sign | Cause |
|---|---|
| `/admin` says it is not connected | `MONGODB_URI` is empty |
| Every save answers "Request blocked" | `SITE_URL` is not the address in the browser |
| Sign-in works but the next page asks again | `SITE_URL` starts with https but the site is opened over http |
| Lost admin password | `npm run create-admin` with the same email |
