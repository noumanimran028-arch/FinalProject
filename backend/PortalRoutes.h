#ifndef PORTAL_ROUTES_H
#define PORTAL_ROUTES_H

#include "ServerAuthHelpers.h"

inline void registerPortalRoutes(httplib::Server& server, const DepartmentManager& manager) {
    server.Get("/api/teacher/me", [&](const httplib::Request& req, httplib::Response& res) {
        string uid = getUserUid(req);
        if (uid.empty()) { sendJson(res, errorResponse("Teacher UID is required"), 400); return; }

        int primaryDeptId = 0, primarySemId = 0, primaryTeacherId = 0;
        string primaryDeptName, primarySemName, teacherName;
        if (!manager.findTeacherByUid(uid, primaryDeptId, primaryDeptName, primarySemId, primarySemName, primaryTeacherId, teacherName)) {
            sendJson(res, errorResponse("Teacher record not found"), 404); return;
        }

        int teacherIds[200], teacherIdCount = 0;
        for (int i = 0; i < manager.getDepartmentCount(); i++) {
            const Department& dept = manager.getDepartmentAt(i);
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getTeacherCount(); k++) {
                    const Teacher& t = sem.getTeacherAt(k);
                    if (t.getFirebaseUid() == uid && teacherIdCount < 200) teacherIds[teacherIdCount++] = t.getTeacherId();
                }
            }
        }

        json assignedCourses = json::array();
        for (int i = 0; i < manager.getDepartmentCount(); i++) {
            const Department& dept = manager.getDepartmentAt(i);
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getCourseCount(); k++) {
                    const Course& c = sem.getCourseAt(k);
                    bool matched = false;
                    for (int m = 0; m < teacherIdCount; m++) {
                        if (c.getAssignedTeacherId() == teacherIds[m]) { matched = true; break; }
                    }
                    if (matched) {
                        assignedCourses.push_back({
                            {"id", c.getCourseId()}, {"name", c.getCourseName()}, {"assignedTeacherId", c.getAssignedTeacherId()},
                            {"departmentId", dept.getDepartmentId()}, {"departmentName", dept.getDepartmentName()},
                            {"semesterId", sem.getSemesterId()}, {"semesterName", sem.getSemesterName()}
                        });
                    }
                }
            }
        }

        sendJson(res, {
            {"success", true},
            {"teacher", {
                {"id", primaryTeacherId}, {"name", teacherName}, {"uid", uid}, {"role", "teacher"},
                {"departmentId", primaryDeptId}, {"departmentName", primaryDeptName},
                {"semesterId", primarySemId}, {"semesterName", primarySemName}
            }},
            {"courses", assignedCourses}
        });
    });

    server.Get("/api/student/me", [&](const httplib::Request& req, httplib::Response& res) {
        string uid = getUserUid(req);
        if (uid.empty()) { sendJson(res, errorResponse("Student UID is required"), 400); return; }

        int deptId = 0, semId = 0, semNumber = 0, studentId = 0;
        string deptName, semName, studentName, role;
        if (!manager.findStudentByUid(uid, deptId, deptName, semId, semName, semNumber, studentId, studentName, role)) {
            sendJson(res, errorResponse("Student record not found"), 404); return;
        }

        json semesterCourses = json::array();
        int dIdx = manager.findDepartmentIndex(deptId);
        if (dIdx != -1) {
            const Department& dept = manager.getDepartmentAt(dIdx);
            int sIdx = dept.findSemesterIndex(semId);
            if (sIdx != -1) {
                const Semester& sem = dept.getSemesterAt(sIdx);
                for (int k = 0; k < sem.getCourseCount(); k++) {
                    const Course& c = sem.getCourseAt(k);
                    semesterCourses.push_back({
                        {"id", c.getCourseId()}, {"name", c.getCourseName()},
                        {"assignedTeacherId", c.getAssignedTeacherId()}, {"assignedTeacherName", c.getAssignedTeacherName()},
                        {"departmentId", deptId}, {"departmentName", deptName}, {"semesterId", semId}, {"semesterName", semName}
                    });
                }
            }
        }

        sendJson(res, {
            {"success", true},
            {"student", {
                {"id", studentId}, {"rollNumber", studentId}, {"name", studentName}, {"uid", uid}, {"role", role},
                {"departmentId", deptId}, {"departmentName", deptName},
                {"semesterId", semId}, {"semesterNumber", semNumber}, {"semesterName", semName}
            }},
            {"courses", semesterCourses}
        });
    });
}

#endif // PORTAL_ROUTES_H
