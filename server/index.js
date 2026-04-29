const express = require('express');
const cors = require('cors');
const { loadData } = require('./data');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api', routes);

async function startServer() {
    await loadData();
    console.log('Data loaded successfully.');
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
}

startServer();
