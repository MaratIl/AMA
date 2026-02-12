const express = require('express');
const aiRouter = require('./routes/ai.router');

const app = express();
app.use(express.json());

app.use('/api', aiRouter);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).send(err.message || 'Что-то пошло не так!');
});

module.exports = app;
