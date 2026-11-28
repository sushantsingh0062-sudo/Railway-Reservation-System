from flask import Flask, request, jsonify
from flask_cors import CORS
from pathlib import Path
from datetime import datetime
import json, uuid

app = Flask(__name__)
CORS(app)
DATA_FILE = Path(__file__).parent / "data" / "db.json"

def load_db():
    with DATA_FILE.open(encoding="utf-8") as f:
        return json.load(f)

def save_db(db):
    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(db, f, indent=2, ensure_ascii=False)

def error(message, status=400):
    return jsonify({"success": False, "message": message}), status

def public_user(user):
    return {k:user[k] for k in ("id","name","email","mobile")}

@app.get("/")
def home():
    return jsonify({"success":True,"project":"Railway Reservation System Backend",
      "mode":"Mock data demo","health":"/api/health"})

@app.get("/api/health")
def health():
    return jsonify({"success":True,"status":"Backend is running"})

@app.post("/api/register")
def register():
    data=request.get_json(silent=True) or {}
    name=str(data.get("name","")).strip()
    email=str(data.get("email","")).strip().lower()
    mobile=str(data.get("mobile","")).strip()
    password=str(data.get("password",""))
    if not all([name,email,mobile,password]):
        return error("name, email, mobile and password are required.")
    if "@" not in email: return error("Enter a valid email address.")
    if len(password)<6: return error("Password must contain at least 6 characters.")
    db=load_db()
    if any(u["email"]==email for u in db["users"]):
        return error("Email is already registered.",409)
    user={"id":db["next_user_id"],"name":name,"email":email,"mobile":mobile,"password":password}
    db["next_user_id"]+=1; db["users"].append(user); save_db(db)
    return jsonify({"success":True,"message":"Registration successful.","user":public_user(user)}),201

@app.post("/api/login")
def login():
    data=request.get_json(silent=True) or {}
    email=str(data.get("email","")).strip().lower()
    password=str(data.get("password",""))
    db=load_db()
    user=next((u for u in db["users"] if u["email"]==email and u["password"]==password),None)
    if not user: return error("Invalid email or password.",401)
    return jsonify({"success":True,"message":"Login successful.",
       "token":"demo-token-"+str(user["id"])+"-"+uuid.uuid4().hex[:8],
       "user":public_user(user)})

@app.get("/api/trains")
def search_trains():
    source=request.args.get("source","").strip().lower()
    destination=request.args.get("destination","").strip().lower()
    date=request.args.get("date","").strip()
    if not source or not destination: return error("source and destination are required.")
    if source==destination: return error("Source and destination must be different.")
    if date:
        try: datetime.strptime(date,"%Y-%m-%d")
        except ValueError: return error("date must use YYYY-MM-DD format.")
    db=load_db()
    matches=[t for t in db["trains"] if source in t["source"].lower() and destination in t["destination"].lower()]
    return jsonify({"success":True,"journey_date":date or None,"count":len(matches),"trains":matches})

@app.get("/api/trains/all")
def all_trains():
    return jsonify({"success":True,"trains":load_db()["trains"]})

@app.post("/api/bookings")
def book_ticket():
    data=request.get_json(silent=True) or {}
    required=("train_id","passenger_name","age","gender","mobile")
    missing=[x for x in required if data.get(x) in (None,"")]
    if missing: return error("Missing fields: "+", ".join(missing))
    try: train_id=int(data["train_id"]); age=int(data["age"])
    except (ValueError,TypeError): return error("train_id and age must be numbers.")
    if age<1 or age>120: return error("Age must be between 1 and 120.")
    db=load_db()
    train=next((t for t in db["trains"] if t["id"]==train_id),None)
    if not train: return error("Train not found.",404)
    if train["seats"]<=0: return error("No seats available.",409)
    bid=db["next_booking_id"]; db["next_booking_id"]+=1
    booking={"booking_id":bid,"pnr":str(7000000000+bid),"train_id":train["id"],
      "train_number":train["number"],"train_name":train["name"],"source":train["source"],
      "destination":train["destination"],"passenger_name":str(data["passenger_name"]).strip(),
      "age":age,"gender":str(data["gender"]),"mobile":str(data["mobile"]),
      "journey_date":data.get("journey_date",""),"fare":train["fare"],"status":"CONFIRMED",
      "booking_time":datetime.now().isoformat(timespec="seconds"),"refund_status":"NOT_APPLICABLE"}
    train["seats"]-=1; db["bookings"].append(booking); save_db(db)
    return jsonify({"success":True,"message":"Ticket booked successfully.","booking":booking}),201

@app.get("/api/bookings/<pnr>")
def check_pnr(pnr):
    booking=next((b for b in load_db()["bookings"] if b["pnr"]==pnr),None)
    if not booking: return error("PNR not found.",404)
    return jsonify({"success":True,"booking":booking})

@app.post("/api/bookings/<pnr>/cancel")
def cancel_ticket(pnr):
    db=load_db()
    booking=next((b for b in db["bookings"] if b["pnr"]==pnr),None)
    if not booking: return error("PNR not found.",404)
    if booking["status"]=="CANCELLED": return error("Ticket is already cancelled.",409)
    booking["status"]="CANCELLED"
    booking["refund_status"]="MOCK_REFUND_INITIATED"
    booking["cancelled_at"]=datetime.now().isoformat(timespec="seconds")
    train=next((t for t in db["trains"] if t["id"]==booking["train_id"]),None)
    if train: train["seats"]+=1
    save_db(db)
    return jsonify({"success":True,"message":"Ticket cancelled.",
      "refund_note":"Mock refund only; no real payment is made.","booking":booking})

@app.get("/api/admin/bookings")
def admin_bookings():
    bookings=load_db()["bookings"]
    return jsonify({"success":True,"count":len(bookings),"bookings":bookings})

@app.post("/api/admin/trains")
def add_train():
    data=request.get_json(silent=True) or {}
    fields=("number","name","source","destination","departure","arrival","fare","seats")
    missing=[x for x in fields if data.get(x) in (None,"")]
    if missing: return error("Missing fields: "+", ".join(missing))
    try: fare=float(data["fare"]); seats=int(data["seats"])
    except (ValueError,TypeError): return error("fare must be numeric and seats an integer.")
    db=load_db()
    train={"id":max([t["id"] for t in db["trains"]],default=100)+1,
      "number":str(data["number"]),"name":str(data["name"]),"source":str(data["source"]),
      "destination":str(data["destination"]),"departure":str(data["departure"]),
      "arrival":str(data["arrival"]),"fare":fare,"seats":seats}
    db["trains"].append(train); save_db(db)
    return jsonify({"success":True,"message":"Train added.","train":train}),201

if __name__=="__main__":
    app.run(host="127.0.0.1",port=5000,debug=True)
