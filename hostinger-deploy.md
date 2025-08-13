# Hostinger Deployment Guide for interaktt.com

## Steps to Deploy on Hostinger:

### 1. Build your application
```bash
npm run build
```

### 2. Upload files to Hostinger
- Go to your Hostinger control panel
- Open File Manager
- Navigate to `public_html` folder (or your interaktt.com domain folder)
- **DELETE all old files** from previous deployment
- Upload ALL contents from the `dist` folder (not the dist folder itself)

### 3. File structure should look like this in public_html:
```
public_html/ (or interaktt.com folder)
├── assets/
│   ├── index-[hash].js
│   ├── index-[hash].css
│   ├── ort.bundle.min-[hash].js
│   ├── ort.webgpu.bundle.min-[hash].js
│   └── [other AI/ML assets]
├── bento-images/
│   ├── bear.png
│   ├── inspire.png
│   ├── san.png
│   ├── ride.png
│   └── [other images]
├── .htaccess ← CRITICAL FILE
├── index.html
├── favicon.ico
├── robots.txt
└── placeholder.svg
```

### 4. Domain Configuration:
- **Primary Domain**: interaktt.com
- **SSL Certificate**: Make sure it's enabled in Hostinger
- **DNS**: Should point to Hostinger's servers

### 5. Test your routes after deployment:
- ✅ https://interaktt.com/ (Landing page)
- ✅ https://interaktt.com/signin (Sign in page)
- ✅ https://interaktt.com/editor (Image editor - protected)
- ✅ https://interaktt.com/payment-success (Payment success)
- ✅ https://interaktt.com/payment-failure (Payment failure)
- ✅ https://interaktt.com/auth/callback (OAuth callback)

### 6. Important Notes for interaktt.com:
- The `.htaccess` file is **CRITICAL** for React Router to work
- Make sure all files from `dist` folder are uploaded to the correct domain folder
- Clear browser cache after deployment (Ctrl+F5)
- The app includes large AI/ML files (~24MB) - ensure they're uploaded

### 7. If routes still don't work:
1. **Check .htaccess location**: Must be in the root of interaktt.com folder
2. **Verify mod_rewrite**: Should be enabled on Hostinger (usually is by default)
3. **Check file permissions**: .htaccess should have 644 permissions
4. **Clear DNS cache**: Use `ipconfig /flushdns` on Windows
5. **Contact Hostinger support** if mod_rewrite is disabled

### 8. Performance Tips:
- The .htaccess includes caching rules for better performance
- Large AI files are cached for 1 year
- HTML files are not cached to ensure updates are seen immediately