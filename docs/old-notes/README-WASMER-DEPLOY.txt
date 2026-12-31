ZC WEB — WASMER STATIC DEPLOY PACKAGE

This archive is prepared for a static-site deployment.

IMPORTANT:
- The archive root contains index.html, Staticfile, _headers, and all required asset folders.
- Upload/deploy the archive contents as the project root. Do not wrap them in another folder.
- No Node/Python build command is required; this is a plain static HTML application.
- Preserve relative paths for uv/, Scramjet/, libcurl/, baremux/, pepe-proxy/, icons/, and assets/.

The source archive had an extra zc_audit/zc-clean-ui/ directory wrapper. This package removes only that wrapper so Wasmer can detect the root static site. Application files and relative paths are otherwise preserved.
