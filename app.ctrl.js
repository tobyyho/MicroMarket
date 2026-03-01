const express = require("express");
const mustacheExpress = require("mustache-express");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const db = new sqlite3.Database("database.sqlite");

app.engine("mustache", mustacheExpress());
app.set("view engine", "mustache");
app.set("views", "./views");

app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// Create table if it doesn't exist
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY,
      item_name TEXT,
      category TEXT,
      amount REAL,
      purchase_date TEXT,
      payment_method TEXT,
      flagged INTEGER
    )
  `);
});

app.post("/create", (req, res) => {
  const item_name = (req.body.item_name || "").trim();
  const category = (req.body.category || "").trim();
  const amount = parseFloat(req.body.amount);
  const purchase_date = (req.body.purchase_date || "").trim();
  const payment_method = (req.body.payment_method || "").trim();

  const errors = [];

  // Validation 1: amount numeric, >0, <10000
  if (Number.isNaN(amount) || amount <= 0 || amount >= 10000) {
    errors.push("Amount must be a number greater than 0 and less than 10,000.");
  }

  // Validation 2: category must be in allowed list
  const validCategories = ["Food", "Transport", "Shopping", "Entertainment", "Other"];
  if (!validCategories.includes(category)) {
    errors.push("Category must be one of: Food, Transport, Shopping, Entertainment, Other.");
  }

  if (errors.length > 0) {
    // Re-render page with current transactions + errors
    return db.all("SELECT * FROM transactions ORDER BY id DESC", [], (err, rows) => {
      if (err) return res.send("Database error: " + err.message);

      res.render("home", {
        title: "MicroMarket",
        transactions: rows,
        errors: errors
      });
    });
  }

  db.run(
    `INSERT INTO transactions (item_name, category, amount, purchase_date, payment_method, flagged)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [item_name, category, amount, purchase_date, payment_method, 0],
    (err) => {
      if (err) return res.send("Insert error: " + err.message);
      res.redirect("/");
    }
  );
});

app.get("/", (req, res) => {
  let sql = "SELECT * FROM transactions";
  const params = [];

  // Filtering
  if (req.query.category) {
    sql += " WHERE category = ?";
    params.push(req.query.category);
  }

  // Sorting
  if (req.query.sort === "amount") {
    sql += " ORDER BY amount DESC";
  } else if (req.query.sort === "date") {
    sql += " ORDER BY purchase_date DESC";
  } else {
    sql += " ORDER BY id DESC";
  }

  db.all(sql, params, (err, rows) => {
    if (err) return res.send("Database error: " + err.message);

    res.render("home", {
      title: "MicroMarket",
      transactions: rows
    });
  });
});

app.get("/toggle/:id", (req, res) => {
  const id = req.params.id;

  db.get("SELECT flagged FROM transactions WHERE id = ?", [id], (err, row) => {
    if (err || !row) return res.redirect("/");

    const newFlag = row.flagged === 1 ? 0 : 1;

    db.run(
      "UPDATE transactions SET flagged = ? WHERE id = ?",
      [newFlag, id],
      () => res.redirect("/")
    );
  });
});

app.get("/delete/:id", (req, res) => {
  const id = req.params.id;

  db.run("DELETE FROM transactions WHERE id = ?", [id], () => {
    res.redirect("/");
  });
});


app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});