# 🚀 Deployment Checklist for interaktt.com

## Pre-Deployment Steps

### 1. Environment Variables
Make sure you have these configured in your environment:
- `VITE_SUPABASE_URL` - Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Your Supabase anonymous key
- `VITE_DODO_PAYMENTS_API_KEY_TEST` - For payment testing
- `VITE_DODO_PAYMENTS_API_KEY_LIVE` - For live payments

### 2. Build the Application
```bash
npm run build
```

## Hostinger Deployment Steps

### 1. Access Hostinger Control Panel
- Login to your Hostinger account
- Go to **File Manager**
- Navigate to your **interaktt.com** domain folder (usually `public_html/interaktt.com` or just `public_html`)

### 2. Clean Previous Deployment
- **DELETE ALL FILES** from the domain folder
- This ensures no old files interfere with the new deployment

### 3. Upload New Files
- Upload **ALL CONTENTS** from the `dist` folder
- **DO NOT** upload the `dist` folder itself, only its contents
- Ensure these critical files are uploaded:
  - ✅ `.htaccess` (CRITICAL for routing)
  - ✅ `index.html`
  - ✅ `assets/` folder (all JS/CSS bundles)
  - ✅ `bento-images/` folder (all images)
  - ✅ `favicon.ico`
  - ✅ `robots.txt`
  - ✅ `placeholder.svg`

### 4. Verify File Structure
Your domain folder should look like this:
```
interaktt.com/ (or public_html/)
├── .htaccess ← MUST BE HERE
├── index.html
├── favicon.ico
├── robots.txt
├── placeholder.svg
├── assets/
│   ├── index-[hash].js
│   ├── index-[hash].css
│   ├── ort.bundle.min-[hash].js
│   ├── ort.webgpu.bundle.min-[hash].js
│   └── ort-wasm-simd-threaded.jsep-[hash].wasm
└── bento-images/
    ├── bear.png
    ├── inspire.png
    ├── san.png
    ├── ride.png
    └── [other images]
```

## Post-Deployment Testing

### 1. Test All Routes
Visit these URLs and verify they work:
- ✅ https://interaktt.com/ (Landing page)
- ✅ https://interaktt.com/signin (Sign in page)
- ✅ https://interaktt.com/editor (Image editor)
- ✅ https://interaktt.com/payment-success (Payment success)
- ✅ https://interaktt.com/payment-failure (Payment failure)
- ✅ https://interaktt.com/auth/callback (OAuth callback)

### 2. Test Direct URL Access
- Open a new browser tab
- Type `https://interaktt.com/signin` directly in the address bar
- It should load the sign-in page (not a 404 error)

### 3. Test Browser Refresh
- Navigate to any page (e.g., `/signin`)
- Press F5 or Ctrl+R to refresh
- The page should reload correctly (not show 404)

## Troubleshooting

### If Routes Don't Work:

1. **Check .htaccess File**
   - Verify it's in the root of your domain folder
   - Check file permissions (should be 644)
   - Ensure it contains the rewrite rules

2. **Clear Browser Cache**
   - Press Ctrl+F5 (hard refresh)
   - Or clear browser cache completely

3. **Check DNS Propagation**
   - Use https://dnschecker.org/ to verify DNS
   - Wait up to 24 hours for full propagation

4. **Verify SSL Certificate**
   - Ensure SSL is enabled in Hostinger
   - Check that https:// works

5. **Contact Hostinger Support**
   - If mod_rewrite is disabled
   - If you need help with file permissions

## Performance Verification

### 1. Check Loading Speed
- Use Google PageSpeed Insights
- Test both mobile and desktop

### 2. Verify Image Loading
- Check that all bento images load correctly
- Verify favicon appears in browser tab

### 3. Test AI Features
- Upload an image in the editor
- Verify background removal works
- Test text-behind-image functionality

## Security Checklist

- ✅ SSL certificate is active (https://)
- ✅ .htaccess prevents access to sensitive files
- ✅ No environment variables exposed in client code
- ✅ All API keys are properly configured

## Success Indicators

✅ All routes work when accessed directly
✅ Browser refresh works on any page
✅ Images and assets load correctly
✅ SSL certificate is active
✅ No console errors in browser
✅ Payment flows work (if configured)
✅ Authentication works (if configured)

---

**Domain**: interaktt.com
**Hosting**: Hostinger
**Framework**: React + Vite
**Routing**: React Router (SPA)
**Last Updated**: $(date)