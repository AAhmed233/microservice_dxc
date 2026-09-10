# Image n8n personnalisee : ajoute Nodemailer + le module local "email-service"
# (n8n/custom-modules/email-service) afin que les workflows Agent 4/Agent 5
# puissent faire `require('nodemailer')` / `require('email-service')` depuis
# un node Code, une fois NODE_FUNCTION_ALLOW_EXTERNAL positionne (voir
# docker-compose.yml). Installation en tant que root dans le node_modules
# GLOBAL de l'image (npm root -g = /usr/local/lib/node_modules), qui se
# trouve etre un ancetre du dossier d'installation de n8n lui-meme
# (/usr/local/lib/node_modules/n8n) : la resolution Node standard le trouve
# donc automatiquement, sans configuration NODE_PATH supplementaire.
FROM n8nio/n8n:latest

USER root

COPY custom-modules/email-service /opt/email-service

# npm install -g <chemin-local> cree un SYMLINK vers ce chemin (pas une copie) :
# /opt/email-service doit donc rester en place dans l'image, ne jamais etre supprime.
RUN cd /opt/email-service \
    && npm install --omit=dev --no-audit --no-fund \
    && npm install -g --no-audit --no-fund nodemailer /opt/email-service

USER node
