#ifndef ADMIN_ROUTES_H
#define ADMIN_ROUTES_H

#include "ServerAuthHelpers.h"

inline void registerAdminRoutes(httplib::Server& server, Admin& admin) {
    server.Post("/api/admin/login", [&](const httplib::Request& req, httplib::Response& res) {
        try {
            json body = json::parse(req.body);
            string uid = body.value("uid", "");
            if (uid.empty()) { sendJson(res, errorResponse("UID is required"), 400); return; }
            if (uid != admin.getFirebaseUid()) { sendJson(res, errorResponse("Admin not found"), 401); return; }
            sendJson(res, {
                {"success", true}, {"message", "Admin login successful"},
                {"user", {{"id", admin.getAdminId()}, {"name", admin.getAdminName()}, {"role", "admin"}, {"uid", admin.getFirebaseUid()}}}
            });
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Post("/api/departments", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            json body = json::parse(req.body);
            if (admin.addDepartment(body.value("id", 0), body.value("name", ""))) {
                sendJson(res, {{"success", true}, {"message", "Department added successfully"}}, 201);
            } else { sendJson(res, errorResponse("Department could not be added"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Get("/api/departments", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        json departments = json::array();
        for (int i = 0; i < admin.getDepartmentCount(); i++) {
            const Department& dept = admin.getDepartmentAt(i);
            json semesters = json::array();
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                semesters.push_back({
                    {"id", sem.getSemesterId()}, {"number", sem.getSemesterNumber()}, {"name", sem.getSemesterName()},
                    {"totalSeats", admin.getSemesterTotalSeats(i, j)},
                    {"admittedStudents", admin.getSemesterAdmittedStudents(i, j)},
                    {"remainingSeats", admin.getSemesterRemainingSeats(i, j)}
                });
            }
            departments.push_back({{"id", dept.getDepartmentId()}, {"name", dept.getDepartmentName()}, {"semesters", semesters}});
        }
        sendJson(res, {{"success", true}, {"departments", departments}});
    });

    server.Post("/api/students", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            json body = json::parse(req.body);
            if (admin.addStudent(body.value("departmentId", 0), body.value("semesterId", 0),
                                   body.value("studentId", 0), body.value("name", ""), "Student", body.value("uid", ""))) {
                sendJson(res, {{"success", true}, {"message", "Student added successfully"}}, 201);
            } else { sendJson(res, errorResponse("Student could not be added"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Put(R"(/api/students/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            int currentId = stoi(req.matches[1]);
            json body = json::parse(req.body);
            int newId = body.value("id", body.value("studentId", currentId));
            string name = body.value("name", "");
            if (newId <= 0 || name.empty()) { sendJson(res, errorResponse("Valid student ID and name are required"), 400); return; }
            if (admin.updateStudent(currentId, body.value("departmentId", 0), body.value("semesterId", 0),
                                      newId, name, body.value("role", "Student"), body.value("uid", ""))) {
                sendJson(res, {{"success", true}, {"message", "Student updated successfully"}});
            } else { sendJson(res, errorResponse("Student not found or duplicate ID"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid request or JSON"), 400); }
    });

    server.Delete(R"(/api/students/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        int deptId = 0, semId = 0;
        if (!parseIntParam(req, "departmentId", deptId) || !parseIntParam(req, "semesterId", semId)) {
            sendJson(res, errorResponse("Invalid departmentId or semesterId"), 400); return;
        }
        try {
            if (admin.deleteStudent(stoi(req.matches[1]), deptId, semId)) {
                sendJson(res, {{"success", true}, {"message", "Student deleted successfully"}});
            } else { sendJson(res, errorResponse("Student not found"), 404); }
        } catch (...) { sendJson(res, errorResponse("Invalid student ID"), 400); }
    });

    server.Post("/api/teachers", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            json body = json::parse(req.body);
            if (admin.addTeacher(body.value("departmentId", 0), body.value("semesterId", 0),
                                   body.value("teacherId", 0), body.value("name", ""), body.value("uid", ""))) {
                sendJson(res, {{"success", true}, {"message", "Teacher added successfully"}}, 201);
            } else { sendJson(res, errorResponse("Teacher could not be added"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Put(R"(/api/teachers/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            int currentId = stoi(req.matches[1]);
            json body = json::parse(req.body);
            int newId = body.value("id", body.value("teacherId", currentId));
            string name = body.value("name", "");
            if (newId <= 0 || name.empty()) { sendJson(res, errorResponse("Valid teacher ID and name are required"), 400); return; }
            if (admin.updateTeacher(currentId, body.value("departmentId", 0), body.value("semesterId", 0),
                                      newId, name, body.value("uid", ""))) {
                sendJson(res, {{"success", true}, {"message", "Teacher updated successfully"}});
            } else { sendJson(res, errorResponse("Teacher not found or duplicate ID"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid request or JSON"), 400); }
    });

    server.Delete(R"(/api/teachers/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        int deptId = 0, semId = 0;
        if (!parseIntParam(req, "departmentId", deptId) || !parseIntParam(req, "semesterId", semId)) {
            sendJson(res, errorResponse("Invalid departmentId or semesterId"), 400); return;
        }
        try {
            if (admin.deleteTeacher(stoi(req.matches[1]), deptId, semId)) {
                sendJson(res, {{"success", true}, {"message", "Teacher deleted successfully"}});
            } else { sendJson(res, errorResponse("Teacher not found"), 404); }
        } catch (...) { sendJson(res, errorResponse("Invalid teacher ID"), 400); }
    });

    server.Post("/api/courses", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            json body = json::parse(req.body);
            if (admin.addCourse(body.value("departmentId", 0), body.value("semesterId", 0),
                                  body.value("courseId", 0), body.value("name", ""))) {
                sendJson(res, {{"success", true}, {"message", "Course added successfully"}}, 201);
            } else { sendJson(res, errorResponse("Course could not be added"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Put(R"(/api/courses/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            int currentId = stoi(req.matches[1]);
            json body = json::parse(req.body);
            int newId = body.value("id", body.value("courseId", currentId));
            string name = body.value("name", "");
            if (newId <= 0 || name.empty()) { sendJson(res, errorResponse("Valid course ID and name are required"), 400); return; }
            if (admin.updateCourse(currentId, body.value("departmentId", 0), body.value("semesterId", 0), newId, name)) {
                sendJson(res, {{"success", true}, {"message", "Course updated successfully"}});
            } else { sendJson(res, errorResponse("Course not found or duplicate ID"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid request or JSON"), 400); }
    });

    server.Delete(R"(/api/courses/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        int deptId = 0, semId = 0;
        if (!parseIntParam(req, "departmentId", deptId) || !parseIntParam(req, "semesterId", semId)) {
            sendJson(res, errorResponse("Invalid departmentId or semesterId"), 400); return;
        }
        try {
            if (admin.deleteCourse(stoi(req.matches[1]), deptId, semId)) {
                sendJson(res, {{"success", true}, {"message", "Course deleted successfully"}});
            } else { sendJson(res, errorResponse("Course not found"), 404); }
        } catch (...) { sendJson(res, errorResponse("Invalid course ID"), 400); }
    });

    server.Post("/api/assign-teacher", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        try {
            json body = json::parse(req.body);
            if (admin.assignTeacherToCourse(body.value("departmentId", 0), body.value("semesterId", 0),
                                            body.value("courseId", 0), body.value("teacherId", 0), body.value("teacherName", ""))) {
                sendJson(res, {{"success", true}, {"message", "Teacher assigned successfully"}});
            } else { sendJson(res, errorResponse("Teacher assignment failed"), 400); }
        } catch (...) { sendJson(res, errorResponse("Invalid JSON"), 400); }
    });

    server.Get("/api/students", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        json students = json::array();
        for (int i = 0; i < admin.getDepartmentCount(); i++) {
            const Department& dept = admin.getDepartmentAt(i);
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getStudentCount(); k++) {
                    const Student& s = sem.getStudentAt(k);
                    students.push_back({
                        {"id", s.getStudentId()}, {"name", s.getStudentName()}, {"role", s.getRole()}, {"uid", s.getFirebaseUid()},
                        {"departmentId", dept.getDepartmentId()}, {"departmentName", dept.getDepartmentName()},
                        {"semesterId", sem.getSemesterId()}, {"semesterName", sem.getSemesterName()}
                    });
                }
            }
        }
        sendJson(res, {{"success", true}, {"students", students}});
    });

    server.Get("/api/teachers", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        json teachers = json::array();
        for (int i = 0; i < admin.getDepartmentCount(); i++) {
            const Department& dept = admin.getDepartmentAt(i);
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getTeacherCount(); k++) {
                    const Teacher& t = sem.getTeacherAt(k);
                    teachers.push_back({
                        {"id", t.getTeacherId()}, {"name", t.getTeacherName()}, {"uid", t.getFirebaseUid()},
                        {"departmentId", dept.getDepartmentId()}, {"departmentName", dept.getDepartmentName()},
                        {"semesterId", sem.getSemesterId()}, {"semesterName", sem.getSemesterName()}
                    });
                }
            }
        }
        sendJson(res, {{"success", true}, {"teachers", teachers}});
    });

    server.Get("/api/courses", [&](const httplib::Request& req, httplib::Response& res) {
        if (!isAdmin(req, admin)) { sendJson(res, errorResponse("Admin not authorized"), 401); return; }
        json courses = json::array();
        for (int i = 0; i < admin.getDepartmentCount(); i++) {
            const Department& dept = admin.getDepartmentAt(i);
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getCourseCount(); k++) {
                    const Course& c = sem.getCourseAt(k);
                    courses.push_back({
                        {"id", c.getCourseId()}, {"name", c.getCourseName()},
                        {"assignedTeacherId", c.getAssignedTeacherId()}, {"assignedTeacherName", c.getAssignedTeacherName()},
                        {"departmentId", dept.getDepartmentId()}, {"departmentName", dept.getDepartmentName()},
                        {"semesterId", sem.getSemesterId()}, {"semesterName", sem.getSemesterName()}
                    });
                }
            }
        }
        sendJson(res, {{"success", true}, {"courses", courses}});
    });
}

#endif // ADMIN_ROUTES_H
