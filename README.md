# Banking Project

A full-stack banking web app built with HTML, CSS, Bootstrap, JavaScript, Node.js, Express, and MySQL.

## Features
- User registration, login, and logout
- Customer profile management
- Accounts management
- Transactions management
- Loans management
- Cards management
- Beneficiaries management
- CRUD APIs for all major modules
- Postman collection for API testing

## Project Structure
- public/ - frontend pages
- config/ - database configuration
- db/ - MySQL schema and seed data
- postman/ - API collection export
- server.js - Express server and REST APIs

## Installation
1. Install Node.js and MySQL.
2. Create a MySQL database and user.
3. Import the SQL file:
   ```bash
   mysql -u root -p < db/banking.sql
   ```
4. Install dependencies:
   ```bash
   npm install
   ```
5. Update the .env file with your MySQL credentials if needed.

## Run the Application
```bash
npm start
```
Then open http://localhost:3000

## API Testing
### Using Postman
1. Import the file from postman/banking_api_collection.json.
2. Set the base_url variable to http://localhost:3000.
3. Run the requests.

### Example login
```json
{
  "email": "admin@bank.com",
  "password": "admin123"
}
```

## Notes
- The default seeded admin user uses the email admin@bank.com and password admin123.
- For production, change the session secret and secure database credentials.
