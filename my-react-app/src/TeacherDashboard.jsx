import { useEffect, useState, useCallback, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { getTeacherProfileData, getTeacherDepartments } from "./lmsApi";
import TeacherAssignmentsPage from "./TeacherAssignmentsPage";
import TeacherNotesPage from "./TeacherNotesPage";
import Spinner from "./Spinner";
import "./TeacherDashboard.css";

const TEACHER_SEM_STORAGE_KEY = "nx_teacher_selected_semester_v1";

function readStoredSemesterKey() {
    try {
        return sessionStorage.getItem(TEACHER_SEM_STORAGE_KEY) || "";
    } catch {
        return "";
    }
}

export default function TeacherDashboard({ user, onLogout }) {
    const uid = user?.uid || "";
    const location = useLocation();

    const [profile, setProfile] = useState(null);
    const [courses, setCourses] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [activeCourseId, setActiveCourseId] = useState(null);
    const [activePage, setActivePage] = useState("hub");
    const [selectedScopeKey, setSelectedScopeKey] = useState(() => readStoredSemesterKey());
    const [pendingAction, setPendingAction] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadScopeData = useCallback(async () => {
        if (!uid) { setLoading(false); return; }
        try {
            setLoading(true);
            setError("");
            const [meData, deptData] = await Promise.all([
                getTeacherProfileData(uid),
                getTeacherDepartments(uid),
            ]);
            setProfile(meData.teacher);
            setCourses(meData.courses || []);
            setDepartments(deptData.departments || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [uid]);

    useEffect(() => {
        loadScopeData();
    }, [loadScopeData]);

    useEffect(() => {
        const navState = location.state;
        if (!navState) return;

        const keyFromState =
            navState.semesterKey ||
            (navState.departmentId != null && navState.semesterId != null
                ? `${navState.departmentId}::${navState.semesterId}`
                : "");

        if (keyFromState) {
            setSelectedScopeKey(keyFromState);
            try {
                sessionStorage.setItem(TEACHER_SEM_STORAGE_KEY, keyFromState);
            } catch {
                // ignore storage errors
            }
        }

        if (navState.teacherAction) {
            setPendingAction(navState.teacherAction);
        }
    }, [location.state]);

    const departmentMap = useMemo(() => {
        const map = new Map();
        for (const d of departments) map.set(String(d.id), d);
        return map;
    }, [departments]);

    const groupedCourses = useMemo(() => {
        const groups = new Map();
        for (const c of courses) {
            const deptId = String(c.departmentId ?? "");
            const semId = String(c.semesterId ?? "");
            const dept = departmentMap.get(deptId);
            const sem = dept?.semesters?.find((s) => String(s.id) === semId);
            const deptName = c.departmentName || dept?.name || "Department";
            const semName = c.semesterName || sem?.name || "Semester";
            const key = `${deptId}::${semId}`;
            let group = groups.get(key);
            if (!group) {
                group = {
                    key,
                    departmentId: deptId,
                    departmentName: deptName,
                    semesterId: semId,
                    semesterName: semName,
                    courses: [],
                };
                groups.set(key, group);
            }
            group.courses.push(c);
        }
        return Array.from(groups.values());
    }, [courses, departmentMap]);

    const visibleGroups = useMemo(() => {
        if (!selectedScopeKey) return groupedCourses;
        const filtered = groupedCourses.filter((g) => g.key === selectedScopeKey);
        return filtered.length ? filtered : groupedCourses;
    }, [groupedCourses, selectedScopeKey]);

    const visibleCourses = useMemo(
        () => visibleGroups.flatMap((g) => g.courses),
        [visibleGroups]
    );

    useEffect(() => {
        if (!pendingAction || !visibleCourses.length) return;
        const firstCourse = visibleCourses[0];
        setActiveCourseId(firstCourse.id);
        if (pendingAction === "upload-notes") {
            setActivePage("notes");
        } else {
            // "upload-assignment" or "submitted-assignments"
            setActivePage("assignments");
        }
        setPendingAction("");
    }, [pendingAction, visibleCourses]);

    const activeCourse = useMemo(
        () => courses.find((c) => String(c.id) === String(activeCourseId)) || null,
        [courses, activeCourseId]
    );

    const goBackToHub = useCallback(() => {
        setActivePage("hub");
        setActiveCourseId(null);
        setPendingAction("");
    }, []);

    if (!uid) {
        return (
            <div className="td-page">
                <div className="td-panel" style={{ textAlign: "center", maxWidth: 480, margin: "80px auto" }}>
                    <h2>Teacher Sign In Required</h2>
                    <p>Please sign in with your registered teacher account.</p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="td-page">
                <Spinner text="Loading your dashboard..." />
            </div>
        );
    }

    if (activePage === "assignments" && activeCourse) {
        return (
            <TeacherAssignmentsPage
                user={user}
                departmentId={String(activeCourse.departmentId)}
                semesterId={String(activeCourse.semesterId)}
                courseId={String(activeCourse.id)}
                courseName={activeCourse.name || activeCourse.courseName || ""}
                departmentName={activeCourse.departmentName || ""}
                semesterName={activeCourse.semesterName || ""}
                onBackToDashboard={goBackToHub}
            />
        );
    }

    if (activePage === "notes" && activeCourse) {
        return (
            <TeacherNotesPage
                user={user}
                departmentId={String(activeCourse.departmentId)}
                semesterId={String(activeCourse.semesterId)}
                courseId={String(activeCourse.id)}
                courseName={activeCourse.name || activeCourse.courseName || ""}
                departmentName={activeCourse.departmentName || ""}
                semesterName={activeCourse.semesterName || ""}
                onBackToDashboard={goBackToHub}
            />
        );
    }

    return (
        <div className="td-page nx-page-enter">
            <header className="td-topbar">
                <div className="td-brand">
                    <div className="td-logo">T</div>
                    <div>
                        <span className="td-kicker">TEACHER PORTAL</span>
                        <h1>Teacher Dashboard</h1>
                    </div>
                </div>
                <div className="td-header-actions">
                    <div className="td-pill">
                        <span className="td-dot" />
                        <strong>{profile?.name || user?.name || "Teacher"}</strong>
                    </div>
                    {onLogout && (
                        <button
                            type="button"
                            className="td-btn-logout"
                            onClick={(e) => { e.preventDefault(); onLogout?.(); }}
                        >
                            Logout
                        </button>
                    )}
                </div>
            </header>

            {error && <div className="td-empty">{error}</div>}

            <section className="td-panel" style={{ marginBottom: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
                    <div>
                        <span className="td-kicker">MY COURSES</span>
                        <h2 style={{ margin: "4px 0 0" }}>
                            Your Assigned Courses
                            <span className="td-count-badge">{visibleCourses.length}</span>
                        </h2>
                    </div>

                    {groupedCourses.length > 1 && (
                        <select
                            value={selectedScopeKey}
                            onChange={(e) => {
                                const val = e.target.value;
                                setSelectedScopeKey(val);
                                try {
                                    if (val) sessionStorage.setItem(TEACHER_SEM_STORAGE_KEY, val);
                                    else sessionStorage.removeItem(TEACHER_SEM_STORAGE_KEY);
                                } catch {
                                    // ignore
                                }
                            }}
                            style={{ padding: "8px 12px" }}
                        >
                            <option value="">All Semesters</option>
                            {groupedCourses.map((g) => (
                                <option key={g.key} value={g.key}>
                                    {g.departmentName} • {g.semesterName}
                                </option>
                            ))}
                        </select>
                    )}
                </div>

                {visibleCourses.length === 0 ? (
                    <div className="td-empty">
                        You have no assigned courses at the moment.
                    </div>
                ) : (
                    visibleGroups.map((group) => (
                        <div className="td-semester-block" key={group.key}>
                            <div className="td-semester-header">
                                <span className="td-semester-dept">{group.departmentName}</span>
                                <span className="td-semester-name">{group.semesterName}</span>
                                <span className="td-semester-count">
                                    {group.courses.length} {group.courses.length === 1 ? "course" : "courses"}
                                </span>
                            </div>

                            <div className="td-courses-grid">
                                {group.courses.map((course) => {
                                    const name = course.name || course.courseName || course.title || "Untitled Course";
                                    return (
                                        <div className="td-course-card" key={course.id}>
                                            <h4 className="td-course-name">{name}</h4>
                                            <div className="td-course-actions">
                                                <button
                                                    type="button"
                                                    className="td-course-action-btn primary"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        setActiveCourseId(course.id);
                                                        setActivePage("assignments");
                                                    }}
                                                >
                                                    📝 Assignments
                                                </button>
                                                <button
                                                    type="button"
                                                    className="td-course-action-btn secondary"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        setActiveCourseId(course.id);
                                                        setActivePage("notes");
                                                    }}
                                                >
                                                    📚 Notes
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))
                )}
            </section>
        </div>
    );
}
