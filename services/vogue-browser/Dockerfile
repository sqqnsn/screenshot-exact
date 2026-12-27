FROM mcr.microsoft.com/playwright:v1.66.0-noble
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts && chown -R pwuser:pwuser /app
COPY --chown=pwuser:pwuser *.mjs ./
USER pwuser
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.mjs"]
