/**
 * SET A - STUDENT RECORD MANAGEMENT API
 * -------------------------------------
 * A REST API built with Node.js, Express.js and Mongoose (MongoDB)
 * that performs CRUD operations on student records.
 *
 * Endpoints:
 *   POST   /students       -> Create a new student
 *   GET    /students       -> Get all students
 *   PUT    /students/:id   -> Update a student by ID
 *   DELETE /students/:id   -> Delete a student by ID
 */

const express = require("express");
const mongoose = require("mongoose");

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 3000;
const MONGO_URI = "mongodb://127.0.0.1:27017/studentDB"; // Database: studentDB

const app = express();

// ---------------------------------------------------------------------------
// Middleware (registered BEFORE any routes)
// ---------------------------------------------------------------------------
// Parses incoming JSON request bodies and makes them available on req.body
app.use(express.json());

// ---------------------------------------------------------------------------
// Mongoose Schema & Model
// ---------------------------------------------------------------------------
const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    age: { type: Number, required: true },
    course: { type: String, required: true },
    branch: { type: String, required: true },
  },
  {
    collection: "students", // Explicit collection name
  }
);

// Model name: "Student"  ->  Collection name: "students"
const Student = mongoose.model("Student", studentSchema, "students");

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/**
 * Returns true when the error was caused by bad client input
 * (failed schema validation or a value that cannot be cast to the
 * schema type, e.g. age: "abc").
 */
const isClientInputError = (err) =>
  err instanceof mongoose.Error.ValidationError ||
  err instanceof mongoose.Error.CastError;

/**
 * Returns true when the value is a plain object with at least one key.
 * Used to reject missing/empty request bodies on update.
 */
const isNonEmptyObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length > 0;

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * CREATE - POST /students
 * Creates a new student from the JSON request body.
 * 201 -> created document
 * 400 -> validation / invalid input error
 */
app.post("/students", async (req, res) => {
  try {
    const student = new Student(req.body);
    const savedStudent = await student.save();
    return res.status(201).json(savedStudent);
  } catch (err) {
    if (isClientInputError(err)) {
      return res.status(400).json({ message: "Invalid input", error: err.message });
    }
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
});

/**
 * READ - GET /students
 * Returns all documents from the "students" collection.
 * 200 -> array of students
 */
app.get("/students", async (req, res) => {
  try {
    const students = await Student.find();
    return res.status(200).json(students);
  } catch (err) {
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
});

/**
 * UPDATE - PUT /students/:id
 * Updates an existing student by its MongoDB ObjectId.
 * 200 -> updated document
 * 400 -> invalid ObjectId, empty body or validation error
 * 404 -> student not found
 */
app.put("/students/:id", async (req, res) => {
  // Reject malformed ObjectIds before querying the database
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid student ID" });
  }

  // Reject missing or empty update bodies
  if (!isNonEmptyObject(req.body)) {
    return res.status(400).json({ message: "Request body must contain at least one field to update" });
  }

  try {
    const updatedStudent = await Student.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true } // return the updated doc & validate changes
    );

    if (!updatedStudent) {
      return res.status(404).json({ message: "Student not found" });
    }

    return res.status(200).json(updatedStudent);
  } catch (err) {
    if (isClientInputError(err)) {
      return res.status(400).json({ message: "Invalid input", error: err.message });
    }
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
});

/**
 * DELETE - DELETE /students/:id
 * Deletes a student by its MongoDB ObjectId.
 * 200 -> success message
 * 400 -> invalid ObjectId
 * 404 -> student not found
 */
app.delete("/students/:id", async (req, res) => {
  // Reject malformed ObjectIds before querying the database
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid student ID" });
  }

  try {
    const deletedStudent = await Student.findByIdAndDelete(req.params.id);

    if (!deletedStudent) {
      return res.status(404).json({ message: "Student not found" });
    }

    return res.status(200).json({
      message: "Student deleted successfully",
      student: deletedStudent,
    });
  } catch (err) {
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Fallback handlers
// ---------------------------------------------------------------------------

// Unknown routes -> 404
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} not found` });
});

// Error handler: malformed JSON in the request body -> 400, anything else -> 500
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Malformed JSON in request body" });
  }
  return res.status(500).json({ message: "Internal server error", error: err.message });
});

// ---------------------------------------------------------------------------
// Start-up: connect to MongoDB FIRST, then start the Express server
// ---------------------------------------------------------------------------
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB (studentDB)");
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
