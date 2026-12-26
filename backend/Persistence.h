#ifndef PERSISTENCE_H
#define PERSISTENCE_H

#include <sqlite3.h>
#include <string>
#include "Database.h"

class Persistence {
public:
    static void ensureCompatibilityTables(Database& db) {
        db.exec(R"SQL(
            CREATE TABLE IF NOT EXISTS app_departments (
                id   INTEGER PRIMARY KEY,
                name TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS app_users (
                id            INTEGER NOT NULL,
                role          TEXT NOT NULL,
                name          TEXT NOT NULL,
                uid           TEXT NOT NULL DEFAULT '',
                department_id INTEGER NOT NULL,
                semester_id   INTEGER NOT NULL,
                PRIMARY KEY (role, id)
            );
            CREATE TABLE IF NOT EXISTS app_courses (
                id                    INTEGER PRIMARY KEY,
                name                  TEXT NOT NULL,
                department_id         INTEGER NOT NULL,
                semester_id           INTEGER NOT NULL,
                assigned_teacher_id   INTEGER NOT NULL DEFAULT 0,
                assigned_teacher_name TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS app_materials (
                id            INTEGER PRIMARY KEY,
                department_id INTEGER NOT NULL,
                semester_id   INTEGER NOT NULL,
                course_id     INTEGER NOT NULL DEFAULT 0,
                teacher_id    INTEGER NOT NULL DEFAULT 0,
                teacher_name  TEXT NOT NULL DEFAULT '',
                entry_type    TEXT NOT NULL DEFAULT 'assignment',
                title         TEXT NOT NULL,
                description   TEXT NOT NULL DEFAULT '',
                due_date      TEXT NOT NULL DEFAULT '',
                notes_text    TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE IF NOT EXISTS app_submissions (
                material_id   INTEGER NOT NULL,
                student_id    INTEGER NOT NULL,
                student_name  TEXT NOT NULL DEFAULT '',
                student_uid   TEXT NOT NULL DEFAULT '',
                solution_text TEXT NOT NULL,
                PRIMARY KEY (material_id, student_id)
            );
        )SQL");
    }

    static void upsertDepartment(Database& db, int id, const std::string& name) {
        const char* sql =
            "INSERT INTO app_departments (id, name) VALUES (?1, ?2) "
            "ON CONFLICT(id) DO UPDATE SET name = excluded.name;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_bind_text(stmt, 2, name.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }

    static void upsertUser(Database& db, const std::string& role, int id, const std::string& name,
                           const std::string& uid, int deptId, int semId) {
        const char* sql =
            "INSERT INTO app_users (id, role, name, uid, department_id, semester_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6) "
            "ON CONFLICT(role, id) DO UPDATE SET "
            "name = excluded.name, uid = excluded.uid, department_id = excluded.department_id, semester_id = excluded.semester_id;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_bind_text(stmt, 2, role.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 3, name.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 4, uid.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_int(stmt, 5, deptId);
            sqlite3_bind_int(stmt, 6, semId);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }

    static void deleteUser(Database& db, const std::string& role, int id) {
        const char* sql = "DELETE FROM app_users WHERE role = ?1 AND id = ?2;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_text(stmt, 1, role.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_int(stmt, 2, id);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }

    static void upsertCourse(Database& db, int id, const std::string& name, int deptId, int semId,
                             int teacherId = 0, const std::string& teacherName = "") {
        const char* sql =
            "INSERT INTO app_courses (id, name, department_id, semester_id, assigned_teacher_id, assigned_teacher_name) "
            "VALUES (?1, ?2, ?3, ?4, ?5, ?6) "
            "ON CONFLICT(id) DO UPDATE SET "
            "name = excluded.name, department_id = excluded.department_id, semester_id = excluded.semester_id, "
            "assigned_teacher_id = excluded.assigned_teacher_id, assigned_teacher_name = excluded.assigned_teacher_name;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_bind_text(stmt, 2, name.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_int(stmt, 3, deptId);
            sqlite3_bind_int(stmt, 4, semId);
            sqlite3_bind_int(stmt, 5, teacherId);
            sqlite3_bind_text(stmt, 6, teacherName.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }

    static void deleteCourse(Database& db, int id) {
        const char* sql = "DELETE FROM app_courses WHERE id = ?1;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }

    static void upsertMaterial(Database& db, int id, int deptId, int semId, int courseId,
                               int teacherId, const std::string& teacherName,
                               const std::string& entryType, const std::string& title,
                               const std::string& description, const std::string& dueDate,
                               const std::string& notesText) {
        const char* sql =
            "INSERT INTO app_materials "
            "(id, department_id, semester_id, course_id, teacher_id, teacher_name, entry_type, title, description, due_date, notes_text) "
            "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11) "
            "ON CONFLICT(id) DO UPDATE SET "
            "department_id = excluded.department_id, semester_id = excluded.semester_id, course_id = excluded.course_id, "
            "teacher_id = excluded.teacher_id, teacher_name = excluded.teacher_name, entry_type = excluded.entry_type, "
            "title = excluded.title, description = excluded.description, due_date = excluded.due_date, notes_text = excluded.notes_text;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_bind_int(stmt, 2, deptId);
            sqlite3_bind_int(stmt, 3, semId);
            sqlite3_bind_int(stmt, 4, courseId);
            sqlite3_bind_int(stmt, 5, teacherId);
            sqlite3_bind_text(stmt, 6, teacherName.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 7, entryType.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 8, title.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 9, description.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 10, dueDate.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 11, notesText.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }

    static void deleteMaterial(Database& db, int id) {
        const char* sql1 = "DELETE FROM app_submissions WHERE material_id = ?1;";
        const char* sql2 = "DELETE FROM app_materials WHERE id = ?1;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql1, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_step(stmt);
            sqlite3_finalize(stmt);
            stmt = nullptr;
        }
        if (sqlite3_prepare_v2(db.handle(), sql2, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, id);
            sqlite3_step(stmt);
            sqlite3_finalize(stmt);
        }
    }

    static void upsertSubmission(Database& db, int materialId, int studentId,
                                 const std::string& studentName, const std::string& studentUid,
                                 const std::string& solutionText) {
        const char* sql =
            "INSERT INTO app_submissions (material_id, student_id, student_name, student_uid, solution_text) "
            "VALUES (?1, ?2, ?3, ?4, ?5) "
            "ON CONFLICT(material_id, student_id) DO UPDATE SET "
            "student_name = excluded.student_name, student_uid = excluded.student_uid, solution_text = excluded.solution_text;";
        sqlite3_stmt* stmt = nullptr;
        if (sqlite3_prepare_v2(db.handle(), sql, -1, &stmt, nullptr) == SQLITE_OK) {
            sqlite3_bind_int(stmt, 1, materialId);
            sqlite3_bind_int(stmt, 2, studentId);
            sqlite3_bind_text(stmt, 3, studentName.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 4, studentUid.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_bind_text(stmt, 5, solutionText.c_str(), -1, SQLITE_TRANSIENT);
            sqlite3_step(stmt);
        }
        if (stmt) sqlite3_finalize(stmt);
    }
};

#endif // PERSISTENCE_H
