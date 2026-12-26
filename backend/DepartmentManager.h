#ifndef DEPARTMENT_MANAGER_H
#define DEPARTMENT_MANAGER_H

#include <sqlite3.h>
#include "DepartmentModel.h"
#include "Persistence.h"

class DepartmentManager {
private:
    Department departments[10];
    int departmentCount = 0;
    Database* db = nullptr;

    bool locateStudentInternal(int studentId, int deptHint, int semHint,
                               int& dIdx, int& sIdx, int& kIdx) const {
        for (int i = 0; i < departmentCount; i++) {
            if (deptHint && departments[i].getDepartmentId() != deptHint) continue;
            for (int j = 0; j < 8; j++) {
                const Semester& sem = departments[i].getSemesterAt(j);
                if (semHint && sem.getSemesterId() != semHint) continue;
                int k = sem.findStudentIndex(studentId);
                if (k != -1) {
                    dIdx = i;
                    sIdx = j;
                    kIdx = k;
                    return true;
                }
            }
        }
        return false;
    }

    bool locateTeacherInternal(int teacherId, int deptHint, int semHint,
                               int& dIdx, int& sIdx, int& kIdx) const {
        for (int i = 0; i < departmentCount; i++) {
            if (deptHint && departments[i].getDepartmentId() != deptHint) continue;
            for (int j = 0; j < 8; j++) {
                const Semester& sem = departments[i].getSemesterAt(j);
                if (semHint && sem.getSemesterId() != semHint) continue;
                int k = sem.findTeacherIndex(teacherId);
                if (k != -1) {
                    dIdx = i;
                    sIdx = j;
                    kIdx = k;
                    return true;
                }
            }
        }
        return false;
    }

    bool locateCourseInternal(int courseId, int deptHint, int semHint,
                              int& dIdx, int& sIdx, int& kIdx) const {
        for (int i = 0; i < departmentCount; i++) {
            if (deptHint && departments[i].getDepartmentId() != deptHint) continue;
            for (int j = 0; j < 8; j++) {
                const Semester& sem = departments[i].getSemesterAt(j);
                if (semHint && sem.getSemesterId() != semHint) continue;
                int k = sem.findCourseIndex(courseId);
                if (k != -1) {
                    dIdx = i;
                    sIdx = j;
                    kIdx = k;
                    return true;
                }
            }
        }
        return false;
    }

    bool isCourseIdTaken(int newId, int ignoreDeptIdx, int ignoreSemIdx, int ignoreCourseIdx) const {
        for (int d = 0; d < departmentCount; d++) {
            for (int s = 0; s < 8; s++) {
                const Semester& sem = departments[d].getSemesterAt(s);
                int count = sem.getCourseCount();
                for (int k = 0; k < count; k++) {
                    if (d == ignoreDeptIdx && s == ignoreSemIdx && k == ignoreCourseIdx) continue;
                    if (sem.getCourseAt(k).getCourseId() == newId) return true;
                }
            }
        }
        return false;
    }

    bool isTeacherIdTaken(int newId, int ignoreDeptIdx, int ignoreSemIdx, int ignoreTeacherIdx) const {
        for (int d = 0; d < departmentCount; d++) {
            for (int s = 0; s < 8; s++) {
                const Semester& sem = departments[d].getSemesterAt(s);
                int count = sem.getTeacherCount();
                for (int k = 0; k < count; k++) {
                    if (d == ignoreDeptIdx && s == ignoreSemIdx && k == ignoreTeacherIdx) continue;
                    if (sem.getTeacherAt(k).getTeacherId() == newId) return true;
                }
            }
        }
        return false;
    }

    bool isStudentIdTaken(int newId, int ignoreDeptIdx, int ignoreSemIdx, int ignoreStudentIdx) const {
        for (int d = 0; d < departmentCount; d++) {
            for (int s = 0; s < 8; s++) {
                const Semester& sem = departments[d].getSemesterAt(s);
                int count = sem.getStudentCount();
                for (int k = 0; k < count; k++) {
                    if (d == ignoreDeptIdx && s == ignoreSemIdx && k == ignoreStudentIdx) continue;
                    if (sem.getStudentAt(k).getStudentId() == newId) return true;
                }
            }
        }
        return false;
    }

public:
    void setDatabase(Database* database) { db = database; }
    Database* getDatabase() const { return db; }

    void loadFromDatabase() {
        if (!db) return;

        sqlite3_stmt* stmt = nullptr;

        if (sqlite3_prepare_v2(db->handle(),
                "SELECT id, name FROM app_departments ORDER BY id;", -1, &stmt, nullptr) == SQLITE_OK) {
            while (sqlite3_step(stmt) == SQLITE_ROW) {
                int id = sqlite3_column_int(stmt, 0);
                const unsigned char* txt = sqlite3_column_text(stmt, 1);
                string name = txt ? reinterpret_cast<const char*>(txt) : "";
                if (departmentCount < 10 && findDepartmentIndex(id) == -1) {
                    departments[departmentCount++].setDepartment(id, name);
                }
            }
            sqlite3_finalize(stmt);
            stmt = nullptr;
        }

        if (sqlite3_prepare_v2(db->handle(),
                "SELECT id, role, name, uid, department_id, semester_id FROM app_users;", -1, &stmt, nullptr) == SQLITE_OK) {
            while (sqlite3_step(stmt) == SQLITE_ROW) {
                int id = sqlite3_column_int(stmt, 0);
                string role = sqlite3_column_text(stmt, 1) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1)) : "";
                string name = sqlite3_column_text(stmt, 2) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2)) : "";
                string uid  = sqlite3_column_text(stmt, 3) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3)) : "";
                int deptId = sqlite3_column_int(stmt, 4);
                int semId  = sqlite3_column_int(stmt, 5);
                int dIdx = findDepartmentIndex(deptId);
                if (dIdx == -1) continue;
                if (role == "teacher") {
                    if (!departments[dIdx].hasTeacherId(id)) {
                        departments[dIdx].addTeacherToSemester(semId, id, name, uid);
                    }
                } else {
                    if (!departments[dIdx].hasStudentId(id)) {
                        departments[dIdx].addStudentToSemester(semId, id, name, role.empty() ? "Student" : role, uid);
                    }
                }
            }
            sqlite3_finalize(stmt);
            stmt = nullptr;
        }

        if (sqlite3_prepare_v2(db->handle(),
                "SELECT id, name, department_id, semester_id, assigned_teacher_id, assigned_teacher_name FROM app_courses;",
                -1, &stmt, nullptr) == SQLITE_OK) {
            while (sqlite3_step(stmt) == SQLITE_ROW) {
                int id = sqlite3_column_int(stmt, 0);
                string name = sqlite3_column_text(stmt, 1) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1)) : "";
                int deptId = sqlite3_column_int(stmt, 2);
                int semId  = sqlite3_column_int(stmt, 3);
                int tId    = sqlite3_column_int(stmt, 4);
                string tName = sqlite3_column_text(stmt, 5) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5)) : "";
                int dIdx = findDepartmentIndex(deptId);
                if (dIdx == -1) continue;
                if (!departments[dIdx].hasCourseId(id)) {
                    departments[dIdx].addCourseToSemester(semId, id, name);
                }
                if (tId > 0) {
                    departments[dIdx].assignTeacherToCourseInSemester(semId, id, tId, tName);
                }
            }
            sqlite3_finalize(stmt);
            stmt = nullptr;
        }

        if (sqlite3_prepare_v2(db->handle(),
                "SELECT id, department_id, semester_id, course_id, teacher_id, teacher_name, "
                "entry_type, title, description, due_date, notes_text FROM app_materials;",
                -1, &stmt, nullptr) == SQLITE_OK) {
            while (sqlite3_step(stmt) == SQLITE_ROW) {
                int id = sqlite3_column_int(stmt, 0);
                int deptId = sqlite3_column_int(stmt, 1);
                int semId  = sqlite3_column_int(stmt, 2);
                int courseId = sqlite3_column_int(stmt, 3);
                int teacherId = sqlite3_column_int(stmt, 4);
                string tName = sqlite3_column_text(stmt, 5) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5)) : "";
                string entryType = sqlite3_column_text(stmt, 6) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6)) : "assignment";
                string title = sqlite3_column_text(stmt, 7) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7)) : "";
                string desc  = sqlite3_column_text(stmt, 8) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8)) : "";
                string due   = sqlite3_column_text(stmt, 9) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9)) : "";
                string notes = sqlite3_column_text(stmt, 10) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10)) : "";

                int dIdx = findDepartmentIndex(deptId);
                if (dIdx == -1) continue;
                departments[dIdx].addAssignmentToSemester(semId, id, title, desc, due, courseId, teacherId, tName);
                int sIdx = departments[dIdx].findSemesterIndex(semId);
                if (sIdx != -1) {
                    const Semester& sem = departments[dIdx].getSemesterAt(sIdx);
                    int aIdx = sem.findAssignmentIndex(id);
                    if (aIdx != -1) {
                        Assignment& a = const_cast<Assignment&>(sem.getAssignmentAt(aIdx));
                        a.setEntryType(entryType);
                        a.setNotesText(notes);
                        a.setDueDate(due);
                    }
                }
            }
            sqlite3_finalize(stmt);
            stmt = nullptr;
        }

        if (sqlite3_prepare_v2(db->handle(),
                "SELECT material_id, student_id, student_name, student_uid, solution_text FROM app_submissions;",
                -1, &stmt, nullptr) == SQLITE_OK) {
            while (sqlite3_step(stmt) == SQLITE_ROW) {
                int matId = sqlite3_column_int(stmt, 0);
                int stuId = sqlite3_column_int(stmt, 1);
                string sName = sqlite3_column_text(stmt, 2) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2)) : "";
                string sUid  = sqlite3_column_text(stmt, 3) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3)) : "";
                string sol   = sqlite3_column_text(stmt, 4) ? reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4)) : "";

                for (int d = 0; d < departmentCount; d++) {
                    for (int s = 0; s < 8; s++) {
                        const Semester& sem = departments[d].getSemesterAt(s);
                        if (sem.findAssignmentIndex(matId) != -1) {
                            departments[d].submitAssignmentSolutionInSemester(
                                sem.getSemesterId(), matId, stuId, sName, sUid, sol);
                        }
                    }
                }
            }
            sqlite3_finalize(stmt);
            stmt = nullptr;
        }
    }

    int getDepartmentCount() const { return departmentCount; }

    const Department& getDepartmentAt(int index) const {
        if (index < 0 || index >= departmentCount) throw out_of_range("Invalid department index");
        return departments[index];
    }

    int findDepartmentIndex(int id) const {
        for (int i = 0; i < departmentCount; i++) if (departments[i].getDepartmentId() == id) return i;
        return -1;
    }

    bool addDepartment(int id, const string& name) {
        if (id <= 0 || name.empty() || departmentCount >= 10 || findDepartmentIndex(id) != -1) return false;
        departments[departmentCount++].setDepartment(id, name);
        if (db) Persistence::upsertDepartment(*db, id, name);
        return true;
    }

    bool locateStudent(int id, int dHint, int sHint, int& d, int& s, int& k) const {
        return locateStudentInternal(id, dHint, sHint, d, s, k);
    }

    bool locateTeacher(int id, int dHint, int sHint, int& d, int& s, int& k) const {
        return locateTeacherInternal(id, dHint, sHint, d, s, k);
    }

    bool locateCourse(int id, int dHint, int sHint, int& d, int& s, int& k) const {
        return locateCourseInternal(id, dHint, sHint, d, s, k);
    }

    bool addCourse(int departmentId, int semesterId, int courseId, const string& courseName) {
        int idx = findDepartmentIndex(departmentId);
        if (idx == -1 || courseId <= 0) return false;
        for (int i = 0; i < departmentCount; i++) if (departments[i].hasCourseId(courseId)) return false;
        if (!departments[idx].addCourseToSemester(semesterId, courseId, courseName)) return false;
        if (db) Persistence::upsertCourse(*db, courseId, courseName, departmentId, semesterId, 0, "");
        return true;
    }

    bool updateCourse(int currentId, int deptHint, int semHint, int newId, const string& newName) {
        int d = -1, s = -1, k = -1;
        if (!locateCourseInternal(currentId, deptHint, semHint, d, s, k)) return false;
        if (isCourseIdTaken(newId, d, s, k)) return false;
        if (!const_cast<Semester&>(departments[d].getSemesterAt(s)).updateCourseAt(k, newId, newName)) return false;
        if (db) {
            if (currentId != newId) Persistence::deleteCourse(*db, currentId);
            const Course& c = departments[d].getSemesterAt(s).getCourseAt(k);
            Persistence::upsertCourse(*db, newId, newName,
                                        departments[d].getDepartmentId(),
                                        departments[d].getSemesterAt(s).getSemesterId(),
                                        c.getAssignedTeacherId(), c.getAssignedTeacherName());
        }
        return true;
    }

    bool deleteCourse(int currentId, int deptHint, int semHint) {
        int d = -1, s = -1, k = -1;
        if (!locateCourseInternal(currentId, deptHint, semHint, d, s, k)) return false;
        if (!const_cast<Semester&>(departments[d].getSemesterAt(s)).deleteCourseAt(k)) return false;
        if (db) Persistence::deleteCourse(*db, currentId);
        return true;
    }

    bool addTeacher(int departmentId, int semesterId, int teacherId, const string& teacherName,
                    const string& firebaseUid = "") {
        int idx = findDepartmentIndex(departmentId);
        if (idx == -1 || teacherId <= 0) return false;
        for (int i = 0; i < departmentCount; i++) if (departments[i].hasTeacherId(teacherId)) return false;
        if (!departments[idx].addTeacherToSemester(semesterId, teacherId, teacherName, firebaseUid)) return false;
        if (db) Persistence::upsertUser(*db, "teacher", teacherId, teacherName, firebaseUid, departmentId, semesterId);
        return true;
    }

    bool updateTeacher(int currentId, int deptHint, int semHint, int newId, const string& newName, const string& uid) {
        int d = -1, s = -1, k = -1;
        if (!locateTeacherInternal(currentId, deptHint, semHint, d, s, k)) return false;
        if (isTeacherIdTaken(newId, d, s, k)) return false;
        if (!const_cast<Semester&>(departments[d].getSemesterAt(s)).updateTeacherAt(k, newId, newName, uid)) return false;
        if (db) {
            if (currentId != newId) Persistence::deleteUser(*db, "teacher", currentId);
            Persistence::upsertUser(*db, "teacher", newId, newName, uid,
                                      departments[d].getDepartmentId(),
                                      departments[d].getSemesterAt(s).getSemesterId());
        }
        return true;
    }

    bool deleteTeacher(int currentId, int deptHint, int semHint) {
        int d = -1, s = -1, k = -1;
        if (!locateTeacherInternal(currentId, deptHint, semHint, d, s, k)) return false;
        if (!const_cast<Semester&>(departments[d].getSemesterAt(s)).deleteTeacherAt(k)) return false;
        if (db) Persistence::deleteUser(*db, "teacher", currentId);
        return true;
    }

    bool addStudent(int departmentId, int semesterId, int studentId, const string& studentName,
                    const string& role = "Student", const string& firebaseUid = "") {
        int idx = findDepartmentIndex(departmentId);
        if (idx == -1 || studentId <= 0) return false;
        for (int i = 0; i < departmentCount; i++) if (departments[i].hasStudentId(studentId)) return false;
        if (!departments[idx].addStudentToSemester(semesterId, studentId, studentName, role, firebaseUid)) return false;
        if (db) Persistence::upsertUser(*db, "student", studentId, studentName, firebaseUid, departmentId, semesterId);
        return true;
    }

    bool updateStudent(int currentId, int deptHint, int semHint, int newId, const string& newName,
                       const string& role, const string& uid) {
        int d = -1, s = -1, k = -1;
        if (!locateStudentInternal(currentId, deptHint, semHint, d, s, k)) return false;
        if (isStudentIdTaken(newId, d, s, k)) return false;
        if (!const_cast<Semester&>(departments[d].getSemesterAt(s)).updateStudentAt(k, newId, newName, role, uid)) return false;
        if (db) {
            if (currentId != newId) Persistence::deleteUser(*db, "student", currentId);
            Persistence::upsertUser(*db, "student", newId, newName, uid,
                                      departments[d].getDepartmentId(),
                                      departments[d].getSemesterAt(s).getSemesterId());
        }
        return true;
    }

    bool deleteStudent(int currentId, int deptHint, int semHint) {
        int d = -1, s = -1, k = -1;
        if (!locateStudentInternal(currentId, deptHint, semHint, d, s, k)) return false;
        if (!const_cast<Semester&>(departments[d].getSemesterAt(s)).deleteStudentAt(k)) return false;
        if (db) Persistence::deleteUser(*db, "student", currentId);
        return true;
    }

    bool assignTeacherToCourse(int departmentId, int semesterId, int courseId, int teacherId, const string& teacherName) {
        int deptIdx = findDepartmentIndex(departmentId);
        if (deptIdx == -1 || teacherId <= 0 || teacherName.empty()) return false;
        int semIdx = departments[deptIdx].findSemesterIndex(semesterId);
        if (semIdx == -1 || !departments[deptIdx].hasCourseInSemester(semesterId, courseId)) return false;

        const Semester& sem = departments[deptIdx].getSemesterAt(semIdx);
        bool addedTeacher = false;
        if (!sem.hasTeacherId(teacherId)) {
            if (!departments[deptIdx].addTeacherToSemester(semesterId, teacherId, teacherName)) return false;
            addedTeacher = true;
        }
        if (!departments[deptIdx].assignTeacherToCourseInSemester(semesterId, courseId, teacherId, teacherName)) return false;

        if (db) {
            if (addedTeacher) {
                Persistence::upsertUser(*db, "teacher", teacherId, teacherName, "", departmentId, semesterId);
            }
            int cIdx = sem.findCourseIndex(courseId);
            string courseName = (cIdx != -1) ? sem.getCourseAt(cIdx).getCourseName() : "";
            Persistence::upsertCourse(*db, courseId, courseName, departmentId, semesterId, teacherId, teacherName);
        }
        return true;
    }

    bool findTeacherByUid(const string& uid, int& deptId, string& deptName,
                          int& semId, string& semName, int& teacherId, string& teacherName) const {
        if (uid.empty()) return false;
        for (int i = 0; i < departmentCount; i++) {
            const Department& dept = departments[i];
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getTeacherCount(); k++) {
                    const Teacher& t = sem.getTeacherAt(k);
                    if (t.getFirebaseUid() == uid) {
                        deptId = dept.getDepartmentId(); deptName = dept.getDepartmentName();
                        semId = sem.getSemesterId(); semName = sem.getSemesterName();
                        teacherId = t.getTeacherId(); teacherName = t.getTeacherName();
                        return true;
                    }
                }
            }
        }
        return false;
    }

    bool findStudentByUid(const string& uid, int& deptId, string& deptName,
                          int& semId, string& semName, int& semNumber,
                          int& studentId, string& studentName, string& role) const {
        if (uid.empty()) return false;
        for (int i = 0; i < departmentCount; i++) {
            const Department& dept = departments[i];
            for (int j = 0; j < 8; j++) {
                const Semester& sem = dept.getSemesterAt(j);
                for (int k = 0; k < sem.getStudentCount(); k++) {
                    const Student& s = sem.getStudentAt(k);
                    if (s.getFirebaseUid() == uid) {
                        deptId = dept.getDepartmentId(); deptName = dept.getDepartmentName();
                        semId = sem.getSemesterId(); semName = sem.getSemesterName(); semNumber = sem.getSemesterNumber();
                        studentId = s.getStudentId(); studentName = s.getStudentName(); role = s.getRole();
                        return true;
                    }
                }
            }
        }
        return false;
    }

    bool uploadAssignment(int departmentId, int semesterId, int assignmentId,
                          const string& title, const string& description, const string& dueDate,
                          int courseId, int teacherId, const string& teacherName) {
        int dIdx = findDepartmentIndex(departmentId);
        if (dIdx == -1) return false;
        return departments[dIdx].addAssignmentToSemester(
            semesterId, assignmentId, title, description, dueDate, courseId, teacherId, teacherName
        );
    }

    bool submitAssignmentSolution(int departmentId, int semesterId, int assignmentId, int studentId,
                                const string& studentName, const string& studentUid,
                                const string& solutionText) {
        int dIdx = findDepartmentIndex(departmentId);
        if (dIdx == -1) return false;
        return departments[dIdx].submitAssignmentSolutionInSemester(
            semesterId, assignmentId, studentId, studentName, studentUid, solutionText
        );
    }

    bool updateAssignment(int departmentId, int semesterId, int assignmentId,
                          int courseId, const string& title, const string& description, const string& dueDate) {
        int dIdx = findDepartmentIndex(departmentId);
        if (dIdx == -1) return false;
        int sIdx = departments[dIdx].findSemesterIndex(semesterId);
        if (sIdx == -1) return false;
        return const_cast<Semester&>(departments[dIdx].getSemesterAt(sIdx))
            .updateAssignment(assignmentId, courseId, title, description, dueDate);
    }

    bool deleteAssignment(int departmentId, int semesterId, int assignmentId) {
        int dIdx = findDepartmentIndex(departmentId);
        if (dIdx == -1) return false;
        int sIdx = departments[dIdx].findSemesterIndex(semesterId);
        if (sIdx == -1) return false;
        return const_cast<Semester&>(departments[dIdx].getSemesterAt(sIdx)).deleteAssignment(assignmentId);
    }
};

#endif // DEPARTMENT_MANAGER_H
