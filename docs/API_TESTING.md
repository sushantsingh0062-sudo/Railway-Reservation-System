# API Testing

Base URL: `http://127.0.0.1:5000`

1. Health: `GET /api/health`
2. Search: `GET /api/trains?source=Mumbai&destination=New%20Delhi`
3. Register: `POST /api/register`
4. Login: `POST /api/login`
5. Book: `POST /api/bookings`
6. Check PNR: `GET /api/bookings/<PNR>`
7. Cancel: `POST /api/bookings/<PNR>/cancel`

For POST requests, use Postman or VS Code Thunder Client, select Body → JSON.
See README.md for sample request bodies.
