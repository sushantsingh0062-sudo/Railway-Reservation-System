# Railway Reservation System – Mock Backend

Beginner-friendly Flask REST API using local JSON mock data.

## Features
- Passenger registration and login
- Train search
- Ticket booking and mock PNR generation
- PNR / ticket status
- Ticket cancellation and mock refund status
- Admin: list bookings and add trains

## Project Structure
- `backend/` — Flask REST API (`app.py`, `requirements.txt`, `data/`)
- `frontend/` — Standalone web UI (`index.html`, `styles.css`, `app.js`)

## Run Backend
Requires Python 3.9+.

```bash
python3 -m venv .venv
```
macOS/Linux:
```bash
source .venv/bin/activate
```
Windows:
```bash
.venv\Scripts\activate
```
Install and start:
```bash
pip install -r backend/requirements.txt
python3 backend/app.py
```
Backend API: http://127.0.0.1:5000
Health: http://127.0.0.1:5000/api/health

## Run Frontend
In a second terminal, serve `frontend/` on a separate port (or open `frontend/index.html` directly):
```bash
python3 -m http.server 5500 --directory frontend
```
Frontend UI: http://127.0.0.1:5500

## Demo login
Email: `demo@example.com`
Password: `demo123`

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/register` | Register passenger |
| POST | `/api/login` | Login |
| GET | `/api/trains?source=Mumbai&destination=New%20Delhi&date=2026-12-01` | Search trains |
| GET | `/api/trains/all` | List sample trains |
| POST | `/api/bookings` | Book ticket |
| GET | `/api/bookings/<PNR>` | Check PNR |
| POST | `/api/bookings/<PNR>/cancel` | Cancel ticket |
| GET | `/api/admin/bookings` | View bookings |
| POST | `/api/admin/trains` | Add train |

## Example JSON

Register:
```json
{"name":"Asha Sharma","email":"asha@example.com","mobile":"9876543211","password":"asha123"}
```

Book:
```json
{"train_id":101,"passenger_name":"Asha Sharma","age":21,"gender":"Female","mobile":"9876543211","journey_date":"2026-12-01"}
```
Use the PNR returned by booking to check or cancel the ticket.

## Data
`backend/data/db.json` stores mock users, trains and bookings. Changes persist locally.
`backend/data/seed_data.json` contains the original sample data.

## Important
This is only a college demonstration backend. Train information is fictional sample data.
No real railway booking, payment, SMS or email is performed. Password storage and demo
login are simplified and are not suitable for production use.
