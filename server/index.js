require('dotenv').config();
const express = require('express');
const cors = require('cors');
const healthRouter = require('./routes/health');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/roles', require('./routes/roles'));
app.use('/api/roles', require('./routes/assess'));
app.use('/api/roles', require('./routes/plans'));
app.use('/api', require('./routes/reviews'));
app.use('/api/lms', require('./routes/lms'));

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
