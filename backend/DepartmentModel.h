#ifndef DEPARTMENT_MODEL_H
#define DEPARTMENT_MODEL_H

#include "Semester.h"

class Department : public Entity {
private:
    Semester semesters[8];

public:
    Department() = default;

    void setName(const string& newName) override {
        if (!newName.empty()) name = newName;
    }
    void setId(int newId) override {
        if (newId > 0) id = newId;
    }

    void setDepartment(int id, const string& name) {
        this->id = id;
        this->name = name;
        for (int i = 0; i < 8; i++) {
            semesters[i] = Semester(id * 100 + (i + 1), i + 1, "Semester " + to_string(i + 1));
        }
    }

    int getDepartmentId() const { return getId(); }
    const string& getDepartmentName() const { return getName(); }

    const Semester& getSemesterAt(int index) const {
        if (index < 0 || index >= 8) throw out_of_range("Invalid semester index");
        return semesters[index];
    }

    int findSemesterIndex(int id) const {
        for (int i = 0; i < 8; i++) if (semesters[i].getSemesterId() == id) return i;
        return -1;
    }

    bool hasCourseInSemester(int semesterId, int courseId) const {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].hasCourseId(courseId);
    }

    bool addStudentToSemester(int semesterId, int studentId, const string& studentName,
                              const string& role = "Student", const string& firebaseUid = "") {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].addStudent(studentId, studentName, role, firebaseUid);
    }

    bool addTeacherToSemester(int semesterId, int teacherId, const string& teacherName,
                              const string& firebaseUid = "") {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].addTeacher(teacherId, teacherName, firebaseUid);
    }

    bool addCourseToSemester(int semesterId, int courseId, const string& courseName) {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].addCourse(courseId, courseName);
    }

    bool hasStudentId(int id) const {
        for (int i = 0; i < 8; i++) if (semesters[i].hasStudentId(id)) return true;
        return false;
    }
    bool hasTeacherId(int id) const {
        for (int i = 0; i < 8; i++) if (semesters[i].hasTeacherId(id)) return true;
        return false;
    }
    bool hasCourseId(int id) const {
        for (int i = 0; i < 8; i++) if (semesters[i].hasCourseId(id)) return true;
        return false;
    }

    void show() const override {
        cout << "\nDepartment ID: " << id << "\nDepartment Name: " << name << "\n";
        for (int i = 0; i < 8; i++) semesters[i].show();
    }

    bool assignTeacherToCourseInSemester(int semesterId, int courseId,
                                       int teacherId, const string& teacherName) {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].assignTeacherToCourse(courseId, teacherId, teacherName);
    }

    bool addAssignmentToSemester(int semesterId, int assignmentId, const string& title,
                               const string& description, const string& dueDate,
                               int courseId, int teacherId, const string& teacherName) {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].addAssignment(
            assignmentId, title, description, dueDate, courseId, teacherId, teacherName
        );
    }

    bool submitAssignmentSolutionInSemester(int semesterId, int assignmentId, int studentId,
                                          const string& studentName, const string& studentUid,
                                          const string& solutionText) {
        int idx = findSemesterIndex(semesterId);
        return idx != -1 && semesters[idx].submitAssignmentSolution(
            assignmentId, studentId, studentName, studentUid, solutionText
        );
    }
};

#endif // DEPARTMENT_MODEL_H
