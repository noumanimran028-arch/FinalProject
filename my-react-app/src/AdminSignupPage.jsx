import { useState } from "react";
import { createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { secondaryAuth, db } from "./firebaseConfig";
import "./AdminSignupPage.css";

export default function AdminSignupPage({ departments = [], onCreated }) {
  const [roleType, setRoleType] = useState("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [savedUid, setSavedUid] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const semesters =
    departments.find((d) => String(d.id) === String(departmentId))?.semesters || [];

  async function handleSignup(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    setSavedUid("");

    try {
      setLoading(true);

      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        email.trim(),
        password
      );
      const uid = cred.user.uid;
      await signOut(secondaryAuth).catch(() => {});

      const trimmedName = name.trim();
      const trimmedEmail = email.trim();

      await setDoc(doc(db, "users", uid), {
        uid,
        name: trimmedName,
        email: trimmedEmail,
        role: roleType,
        departmentId: Number(departmentId),
        semesterId: Number(semesterId)
      });

      setSavedUid(uid);
      setMessage(
        `${roleType === "student" ? "Student" : "Teacher"} account created for ${trimmedName}. UID: ${uid}`
      );

      setName("");
      setEmail("");
      setPassword("");
      await onCreated?.(uid);
    } catch (err) {
      await signOut(secondaryAuth).catch(() => {});
      setError(err.message || "Unable to complete sign up.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="nx-dashboard">
      <header className="nx-topbar">
        <div className="nx-brand">
          <div className="nx-logo-mark">+</div>
          <div>
            <span className="nx-kicker">FIREBASE REGISTRATION</span>
            <h1>Sign Up Student / Teacher</h1>
          </div>
        </div>
      </header>

      {message && (
        <div className="nx-toast nx-toast-success" role="status">
          <span>✓</span>
          <p>{message}</p>
        </div>
      )}

      {error && (
        <div className="nx-toast nx-toast-error" role="alert">
          <span>!</span>
          <p>{error}</p>
        </div>
      )}

      <section className="nx-panel">
        <div className="nx-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={roleType === "student"}
            className={`nx-tab ${roleType === "student" ? "active" : ""}`}
            onClick={() => setRoleType("student")}
          >
            + Sign Up Student
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={roleType === "teacher"}
            className={`nx-tab ${roleType === "teacher" ? "active" : ""}`}
            onClick={() => setRoleType("teacher")}
          >
            + Sign Up Teacher
          </button>
        </div>

        <form className="nx-form" onSubmit={handleSignup}>
          <div className="nx-form-row">
            <div className="nx-field">
              <label htmlFor="su-name">Full Name</label>
              <input
                id="su-name"
                type="text"
                placeholder={roleType === "student" ? "e.g. Muhammad Nouman" : "e.g. Dr. Ayesha Khan"}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="nx-field">
              <label htmlFor="su-dept">Department</label>
              <select
                id="su-dept"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setSemesterId("");
                }}
                required
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="nx-form-row">
            <div className="nx-field">
              <label htmlFor="su-sem">Semester</label>
              <select
                id="su-sem"
                value={semesterId}
                onChange={(e) => setSemesterId(e.target.value)}
                required
                disabled={!departmentId}
              >
                <option value="">Select Semester</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="nx-field">
              <label htmlFor="su-email">Email</label>
              <input
                id="su-email"
                type="email"
                placeholder="user@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="nx-form-row">
            <div className="nx-field">
              <label htmlFor="su-password">Password</label>
              <input
                id="su-password"
                type="password"
                minLength={6}
                placeholder="Set password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {savedUid && (
            <div className="nx-field">
              <label htmlFor="su-uid">Saved Firebase UID</label>
              <input id="su-uid" type="text" readOnly value={savedUid} />
            </div>
          )}

          <button className="nx-primary-btn" type="submit" disabled={loading}>
            {loading
              ? "Creating Account..."
              : `Sign Up ${roleType === "student" ? "Student" : "Teacher"}`}
          </button>
        </form>
      </section>
    </div>
  );
}
