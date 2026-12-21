# Web "Los que nos quedamos"

Página de venta del ebook en Netlify (carpeta `public/`), con cobro por Flow y entrega automática por correo.

- `netlify/functions/`: crear el pago, confirmar con Flow, retorno del comprador y guía gratis.
- `apps-script/Codigo.gs`: ayudante de Google (planilla + correos). Se pega en Apps Script desde la cuenta de la marca.
- Variables en Netlify (Keys and secrets): APPS_SCRIPT_URL, APPS_SCRIPT_SECRET, SITE_URL, FLOW_ENV, FLOW_API_KEY, FLOW_SECRET_KEY, META_PIXEL_ID, META_CAPI_TOKEN.

Web lista. Repositorio público: las claves viven solo en Netlify y en Apps Script.
