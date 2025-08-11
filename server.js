// Initial setup commands:
// npx license mit
// npx gitignore node
// npx covgen YOUR_EMAIL_ADDRESS
// npm init -y
// npm install express cors nodemon
// To run the server, use the command:
// nodemon server.js


const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get('/', (request, result) => {
  result.sendFile(`${__dirname}/index.html`);  
});

app.listen(port, () => {
    console.log(`CORS-enabled web server running at http://localhost:${port}`);
});
