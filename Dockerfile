FROM node:24-bookworm-slim
WORKDIR /app
COPY index.html server.mjs ./
RUN mkdir -p /data && chown node:node /data
USER node
RUN SELF_TEST=1 node server.mjs
EXPOSE 3000
CMD ["node","server.mjs"]
