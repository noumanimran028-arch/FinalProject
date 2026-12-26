#ifndef ASSIGNMENT_ROUTES_H
#define ASSIGNMENT_ROUTES_H

#include "ServerAuthHelpers.h"
#include "Persistence.h"

inline void registerAssignmentRoutes(httplib::Server& server, const Admin& admin, DepartmentManager& manager) {
    server.Post("/api/teacher/assignments", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);
            string uid = getUserUid(req, &body);

            int deptId = 0, semId = 0, foundTeacherId = 0;
            string deptName, semName, foundTeacherName;
            if (!manager.findTeacherByUid(uid, deptId, deptName, semId, semName, foundTeacherId, foundTeacherName)) {
                sendJson(res, errorResponse("Unauthorized teacher UID"), 401); return;
            }

            int departmentId = body.value("departmentId", deptId);
            int semesterId = body.value("semesterId", semId);
            if (!isTeacherAllowedForDeptSem(manager, uid, departmentId, semesterId)) {
                sendJson(res, errorResponse("Access denied: You are not assigned to this department or semester."), 403); return;
            }

            int assignmentId = body.value("assignmentId", 0);
            int courseId = body.value("courseId", 0);
            string title = body.value("title", "");
            string description = body.value("description", "");
            string entryType = normalizeEntryType(body.value("entryType", "assignment"));
            string dueDate = entryType == "note" ? "" : body.value("dueDate", "");
            string notesText = body.value("notesText", "");

            if (manager.uploadAssignment(departmentId, semesterId, assignmentId, title, description, dueDate, courseId, foundTeacherId, foundTeacherName)) {
                int dIdx = manager.findDepartmentIndex(departmentId);
                if (dIdx != -1) {
                    const Department& dept = manager.getDepartmentAt(dIdx);
                    int sIdx = dept.findSemesterIndex(semesterId);
                    if (sIdx != -1) {
                        const Semester& sem = dept.getSemesterAt(sIdx);
                        int aIdx = sem.findAssignmentIndex(assignmentId);
                        if (aIdx != -1) {
                            Assignment& created = const_cast<Assignment&>(sem.getAssignmentAt(aIdx));
                            created.setEntryType(entryType);
                            created.setNotesText(notesText);
                            created.setDueDate(dueDate);
                        }
                    }
                }
                if (Database* db = manager.getDatabase()) {
                    Persistence::upsertMaterial(*db, assignmentId, departmentId, semesterId, courseId,
                                                  foundTeacherId, foundTeacherName, entryType, title,
                                                  description, dueDate, notesText);
                }
                sendJson(res, {
                    {"success", true},
                    {"message", entryType == "note" ? "Notes uploaded to semester successfully" : "Assignment uploaded to semester successfully"},
                    {"entryType", entryType}
                }, 201);
            } else {
                sendJson(res, errorResponse("Could not upload assignment. Check department, semester, or duplicate ID."), 400);
            }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Post("/api/student/assignments/submit", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);
            string uid = getUserUid(req, &body);

            int deptId = 0, semId = 0, semNumber = 0, foundStudentId = 0;
            string deptName, semName, foundStudentName, role;
            if (!manager.findStudentByUid(uid, deptId, deptName, semId, semName, semNumber, foundStudentId, foundStudentName, role)) {
                sendJson(res, errorResponse("Unauthorized student UID"), 401); return;
            }

            int departmentId = body.value("departmentId", deptId);
            int semesterId = body.value("semesterId", semId);
            int assignmentId = body.value("assignmentId", 0);
            string solutionText = body.value("solutionText", "");
            if (assignmentId <= 0 || solutionText.empty()) {
                sendJson(res, errorResponse("Assignment ID and solution text are required"), 400); return;
            }

            int dIdx = manager.findDepartmentIndex(departmentId);
            if (dIdx != -1) {
                const Department& dept = manager.getDepartmentAt(dIdx);
                int sIdx = dept.findSemesterIndex(semesterId);
                if (sIdx != -1) {
                    const Semester& sem = dept.getSemesterAt(sIdx);
                    int aIdx = sem.findAssignmentIndex(assignmentId);
                    if (aIdx != -1 && normalizeEntryType(sem.getAssignmentAt(aIdx).getEntryType()) == "note") {
                        sendJson(res, errorResponse("Notes are read-only and do not accept submissions."), 400); return;
                    }
                }
            }

            if (manager.submitAssignmentSolution(departmentId, semesterId, assignmentId, foundStudentId, foundStudentName, uid, solutionText)) {
                if (Database* db = manager.getDatabase()) {
                    Persistence::upsertSubmission(*db, assignmentId, foundStudentId, foundStudentName, uid, solutionText);
                }
                sendJson(res, {{"success", true}, {"message", "Assignment solution submitted successfully"}}, 201);
            } else { sendJson(res, errorResponse("Assignment not found in selected department/semester"), 404); }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Get("/api/assignments", [&](const httplib::Request& req, httplib::Response& res) {
        int filterDeptId = 0, filterSemId = 0;
        if (!parseIntParam(req, "departmentId", filterDeptId) || !parseIntParam(req, "semesterId", filterSemId)) {
            sendJson(res, errorResponse("Invalid departmentId or semesterId query parameter"), 400); return;
        }

        bool isAdminReq = isAdmin(req, admin);
        string requesterUid = getUserUid(req);
        bool isTeacherReq = false;
        if (!isAdminReq && !requesterUid.empty()) {
            int tD = 0, tS = 0, tId = 0;
            string tDN, tSN, tN;
            isTeacherReq = manager.findTeacherByUid(requesterUid, tD, tDN, tS, tSN, tId, tN);
        }

        if (isTeacherReq && filterDeptId != 0 && filterSemId != 0 &&
            !isTeacherAllowedForDeptSem(manager, requesterUid, filterDeptId, filterSemId)) {
            sendJson(res, errorResponse("Access denied: You do not have permission to view this semester."), 403); return;
        }

        json list = json::array();
        for (int i = 0; i < manager.getDepartmentCount(); i++) {
            const Department& dept = manager.getDepartmentAt(i);
            if (filterDeptId != 0 && dept.getDepartmentId() != filterDeptId) continue;
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                if (filterSemId != 0 && sem.getSemesterId() != filterSemId) continue;
                if (isTeacherReq && !isTeacherInSemester(sem, requesterUid)) continue;
                for (int k = 0; k < sem.getAssignmentCount(); k++) {
                    const Assignment& a = sem.getAssignmentAt(k);
                    json subs = json::array();
                    for (int s = 0; s < a.getSubmissionCount(); s++) {
                        const Submission& sub = a.getSubmissionAt(s);
                        subs.push_back({{"studentId", sub.getStudentId()}, {"studentName", sub.getStudentName()}, {"uid", sub.getStudentUid()}, {"solutionText", sub.getSolutionText()}});
                    }
                    list.push_back({
                        {"id", a.getAssignmentId()}, {"title", a.getTitle()}, {"description", a.getDescription()}, {"dueDate", a.getDueDate()},
                        {"notesText", a.getNotesText()}, {"entryType", normalizeEntryType(a.getEntryType())}, {"courseId", a.getCourseId()},
                        {"teacherId", a.getTeacherId()}, {"teacherName", a.getTeacherName()},
                        {"departmentId", dept.getDepartmentId()}, {"departmentName", dept.getDepartmentName()},
                        {"semesterId", sem.getSemesterId()}, {"semesterName", sem.getSemesterName()}, {"submissions", subs}
                    });
                }
            }
        }
        sendJson(res, {{"success", true}, {"assignments", list}});
    });

    server.Get("/api/teacher/departments", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAuthorizedStaffOrAdmin(req, admin, manager)) { sendJson(res, errorResponse("Unauthorized access"), 401); return; }
        string uid = getUserUid(req);
        bool isAdminReq = isAdmin(req, admin);

        json departments = json::array();
        for (int i = 0; i < manager.getDepartmentCount(); i++) {
            const Department& dept = manager.getDepartmentAt(i);
            json semesters = json::array();
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                if (isAdminReq || isTeacherInSemester(sem, uid)) {
                    semesters.push_back({{"id", sem.getSemesterId()}, {"number", sem.getSemesterNumber()}, {"name", sem.getSemesterName()}});
                }
            }
            if (isAdminReq || !semesters.empty()) {
                departments.push_back({{"id", dept.getDepartmentId()}, {"name", dept.getDepartmentName()}, {"semesters", semesters}});
            }
        }
        sendJson(res, {{"success", true}, {"departments", departments}});
    });

    server.Put(R"(/api/teacher/assignments/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            int assignmentId = stoi(req.matches[1]);
            json body = json::parse(req.body);
            string uid = getUserUid(req, &body);

            int deptId = body.value("departmentId", 0), semId = body.value("semesterId", 0), courseId = body.value("courseId", 0);
            string title = body.value("title", ""), description = body.value("description", "");
            bool hasEntryType = body.contains("entryType"), hasNotesText = body.contains("notesText");
            string entryType = normalizeEntryType(body.value("entryType", "assignment"));
            string dueDate = entryType == "note" ? "" : body.value("dueDate", "");
            string notesText = body.value("notesText", "");

            if (!isAdmin(req, admin)) {
                int tDept = 0, tSem = 0, foundTeacherId = 0;
                string tDeptName, tSemName, tName;
                if (!manager.findTeacherByUid(uid, tDept, tDeptName, tSem, tSemName, foundTeacherId, tName)) {
                    sendJson(res, errorResponse("Unauthorized teacher UID"), 401); return;
                }
                if (!isTeacherAllowedForDeptSem(manager, uid, deptId, semId)) {
                    sendJson(res, errorResponse("Access denied for this department/semester"), 403); return;
                }
                int dIdx = manager.findDepartmentIndex(deptId);
                int sIdx = dIdx != -1 ? manager.getDepartmentAt(dIdx).findSemesterIndex(semId) : -1;
                if (dIdx == -1 || sIdx == -1) { sendJson(res, errorResponse("Department or semester not found"), 404); return; }
                const Semester& sem = manager.getDepartmentAt(dIdx).getSemesterAt(sIdx);
                int aIdx = sem.findAssignmentIndex(assignmentId);
                if (aIdx == -1) { sendJson(res, errorResponse("Assignment not found"), 404); return; }
                if (sem.getAssignmentAt(aIdx).getTeacherId() != foundTeacherId) {
                    sendJson(res, errorResponse("You can only edit your own assignments"), 403); return;
                }
            }

            if (manager.updateAssignment(deptId, semId, assignmentId, courseId, title, description, dueDate)) {
                int dIdx = manager.findDepartmentIndex(deptId);
                if (dIdx != -1) {
                    const Department& dept = manager.getDepartmentAt(dIdx);
                    int sIdx = dept.findSemesterIndex(semId);
                    if (sIdx != -1) {
                        const Semester& sem = dept.getSemesterAt(sIdx);
                        int aIdx = sem.findAssignmentIndex(assignmentId);
                        if (aIdx != -1) {
                            Assignment& target = const_cast<Assignment&>(sem.getAssignmentAt(aIdx));
                            if (hasEntryType) target.setEntryType(entryType);
                            if (hasNotesText) target.setNotesText(notesText);
                            if (normalizeEntryType(target.getEntryType()) == "note") target.setDueDate("");

                            if (Database* db = manager.getDatabase()) {
                                Persistence::upsertMaterial(*db, assignmentId, deptId, semId,
                                                              target.getCourseId(), target.getTeacherId(),
                                                              target.getTeacherName(), normalizeEntryType(target.getEntryType()),
                                                              target.getTitle(), target.getDescription(),
                                                              target.getDueDate(), target.getNotesText());
                            }
                        }
                    }
                }
                sendJson(res, {{"success", true}, {"message", "Assignment updated successfully"}});
            } else { sendJson(res, errorResponse("Assignment could not be updated"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid request or JSON"), 400); }
    });

    server.Delete(R"(/api/teacher/assignments/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        int deptId = 0, semId = 0;
        if (!parseIntParam(req, "departmentId", deptId) || !parseIntParam(req, "semesterId", semId)) {
            sendJson(res, errorResponse("Invalid departmentId or semesterId"), 400); return;
        }
        string uid = getUserUid(req);

        try {
            int assignmentId = stoi(req.matches[1]);
            if (!isAdmin(req, admin)) {
                int tDept = 0, tSem = 0, foundTeacherId = 0;
                string tDeptName, tSemName, tName;
                if (!manager.findTeacherByUid(uid, tDept, tDeptName, tSem, tSemName, foundTeacherId, tName)) {
                    sendJson(res, errorResponse("Unauthorized teacher UID"), 401); return;
                }
                if (!isTeacherAllowedForDeptSem(manager, uid, deptId, semId)) {
                    sendJson(res, errorResponse("Access denied for this department/semester"), 403); return;
                }
                int dIdx = manager.findDepartmentIndex(deptId);
                int sIdx = dIdx != -1 ? manager.getDepartmentAt(dIdx).findSemesterIndex(semId) : -1;
                const Semester& sem = manager.getDepartmentAt(dIdx).getSemesterAt(sIdx);
                int aIdx = sem.findAssignmentIndex(assignmentId);
                if (aIdx == -1) { sendJson(res, errorResponse("Assignment not found"), 404); return; }
                if (sem.getAssignmentAt(aIdx).getTeacherId() != foundTeacherId) {
                    sendJson(res, errorResponse("You can only delete your own assignments"), 403); return;
                }
            }

            if (manager.deleteAssignment(deptId, semId, assignmentId)) {
                if (Database* db = manager.getDatabase()) {
                    Persistence::deleteMaterial(*db, assignmentId);
                }
                sendJson(res, {{"success", true}, {"message", "Assignment deleted successfully"}});
            } else { sendJson(res, errorResponse("Assignment not found"), 404); }
        } catch (...) { sendJson(res, errorResponse("Invalid assignment ID"), 400); }
    });
}

#endif // ASSIGNMENT_ROUTES_H
