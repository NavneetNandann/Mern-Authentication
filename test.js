import express from 'express';
const app = express();

app.get('/test', (req, res) => {
    res.json({ message: 'Test working!' });
});

// ✅ CORRECT: parameter name after *
app.all('/*path', (req, res) => {
    res.status(404).json({ message: 'Not found' });
});

app.listen(4001, () => {
    console.log('✅ Test server running on port 4001');
});