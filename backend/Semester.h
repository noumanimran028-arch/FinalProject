#ifndef SEMESTER_H
#define SEMESTER_H

#include "Entity.h"
#include "Course.h"
#include "People.h"
#include "Assignment.h"

class Semester : public Entity {
private:
    int semesterNumber = 0;
    Student students[100];
    int studentCount = 0;
    Course courses[8];
    int courseCount = 0;
    Teacher teachers[50];
    int teacherCount = 0;
    Assignment assignments[50];
    int assignmentCount = 0;

public:
    Semester() = default;
    Semester(int id, int number, string name)
        : Entity(id, move(name)), semesterNumber(number) {}

    int getSemesterId() const { return getId(); }
    int getSemesterNumber() const { return semesterNumber; }
    const string& getSemesterName() const { return getName(); }
    int getStudentCount() const { return studentCount; }
    int getCourseCount() const { return courseCount; }
    int getTeacherCount() const { return teacherCount; }
    int getAssignmentCount() const { return assignmentCount; }

    void setName(const string& newName) override {
        if (!newName.empty()) name = newName;
    }
    void setId(int newId) override {
        if (newId > 0) id = newId;
    }

    const Student& getStudentAt(int index) const {
        if (index < 0 || index >= studentCount) throw out_of_range("Invalid student index");
        return students[index];
    }
    const Course& getCourseAt(int index) const {
        if (index < 0 || index >= courseCount) throw out_of_range("Invalid course index");
        return courses[index];
    }
    const Teacher& getTeacherAt(int index) const {
        if (index < 0 || index >= teacherCount) throw out_of_range("Invalid teacher index");
        return teachers[index];
    }
    const Assignment& getAssignmentAt(int index) const {
        if (index < 0 || index >= assignmentCount) throw out_of_range("Invalid assignment index");
        return assignments[index];
    }

    int findStudentIndex(int studentId) const {
        for (int i = 0; i < studentCount; i++) if (students[i].getStudentId() == studentId) return i;
        return -1;
    }
    int findTeacherIndex(int teacherId) const {
        for (int i = 0; i < teacherCount; i++) if (teachers[i].getTeacherId() == teacherId) return i;
        return -1;
    }
    int findCourseIndex(int courseId) const {
        for (int i = 0; i < courseCount; i++) if (courses[i].getCourseId() == courseId) return i;
        return -1;
    }
    int findAssignmentIndex(int assignmentId) const {
        for (int i = 0; i < assignmentCount; i++) if (assignments[i].getAssignmentId() == assignmentId) return i;
        return -1;
    }

    bool hasStudentId(int id) const { return findStudentIndex(id) != -1; }
    bool hasTeacherId(int id) const { return findTeacherIndex(id) != -1; }
    bool hasCourseId(int id) const { return findCourseIndex(id) != -1; }
    bool hasAssignmentId(int assignmentId) const { return findAssignmentIndex(assignmentId) != -1; }

    bool addStudent(int id, const string& name, const string& role = "Student",
                    const string& firebaseUid = "") {
        if (id <= 0 || name.empty() || studentCount >= 100 || hasStudentId(id)) return false;
        students[studentCount++] = Student(id, name, role, firebaseUid);
        return true;
    }

    bool updateStudentAt(int idx, int newId, const string& newName,
                         const string& role, const string& uid) {
        if (idx < 0 || idx >= studentCount || newId <= 0 || newName.empty()) return false;
        students[idx].setId(newId);
        students[idx].setName(newName);
        students[idx].setRole(role);
        students[idx].setFirebaseUid(uid);
        return true;
    }

    bool deleteStudentAt(int idx) {
        if (idx < 0 || idx >= studentCount) return false;
        for (int i = idx; i < studentCount - 1; i++) students[i] = students[i + 1];
        studentCount--;
        return true;
    }

    bool addCourse(int id, const string& name) {
        if (id <= 0 || name.empty() || courseCount >= 8 || hasCourseId(id)) return false;
        courses[courseCount++] = Course(id, name);
        return true;
    }

    bool updateCourseAt(int idx, int newId, const string& newName) {
        if (idx < 0 || idx >= courseCount || newId <= 0 || newName.empty()) return false;
        courses[idx].setId(newId);
        courses[idx].setName(newName);
        return true;
    }

    bool deleteCourseAt(int idx) {
        if (idx < 0 || idx >= courseCount) return false;
        for (int i = idx; i < courseCount - 1; i++) courses[i] = courses[i + 1];
        courseCount--;
        return true;
    }

    bool addTeacher(int id, const string& name, const string& firebaseUid = "") {
        if (id <= 0 || name.empty() || teacherCount >= 50 || hasTeacherId(id)) return false;
        teachers[teacherCount++] = Teacher(id, name, firebaseUid);
        return true;
    }

    bool updateTeacherAt(int idx, int newId, const string& newName, const string& uid) {
        if (idx < 0 || idx >= teacherCount || newId <= 0 || newName.empty()) return false;
        teachers[idx].setId(newId);
        teachers[idx].setName(newName);
        teachers[idx].setFirebaseUid(uid);
        return true;
    }

    bool deleteTeacherAt(int idx) {
        if (idx < 0 || idx >= teacherCount) return false;
        int removedTeacherId = teachers[idx].getTeacherId();
        for (int i = idx; i < teacherCount - 1; i++) teachers[i] = teachers[i + 1];
        teacherCount--;
        for (int i = 0; i < courseCount; i++) {
            if (courses[i].getAssignedTeacherId() == removedTeacherId) courses[i].clearAssignedTeacher();
        }
        return true;
    }

    void show() const override {
        cout << "\nSemester ID: " << id << " | Number: " << semesterNumber << " | Name: " << name << "\n";
        for (int i = 0; i < studentCount; i++) students[i].show();
        for (int i = 0; i < courseCount; i++) courses[i].show();
        for (int i = 0; i < teacherCount; i++) teachers[i].show();
    }

    bool assignTeacherToCourse(int courseId, int teacherId, const string& teacherName) {
        for (int i = 0; i < courseCount; i++) {
            if (courses[i].getCourseId() == courseId) {
                courses[i].assignTeacher(teacherId, teacherName);
                return true;
            }
        }
        return false;
    }

    int getTotalSeats() const { return 100; }
    int getRemainingSeats() const { return getTotalSeats() - studentCount; }

    bool addAssignment(int assignmentId, const string& title, const string& description,
                       const string& dueDate, int courseId, int teacherId, const string& teacherName) {
        if (assignmentId <= 0 || title.empty() || assignmentCount >= 50 || hasAssignmentId(assignmentId)) return false;
        assignments[assignmentCount++] = Assignment(
            assignmentId, title, description, dueDate, courseId, teacherId, teacherName
        );
        return true;
    }

    bool submitAssignmentSolution(int assignmentId, int studentId, const string& studentName,
                                const string& studentUid, const string& solutionText) {
        int idx = findAssignmentIndex(assignmentId);
        if (idx == -1) return false;
        assignments[idx].upsertSubmission(studentId, studentName, studentUid, solutionText);
        return true;
    }

    bool updateAssignment(int assignmentId, int courseId, const string& title,
                          const string& description, const string& dueDate) {
        int idx = findAssignmentIndex(assignmentId);
        if (idx == -1 || title.empty()) return false;
        assignments[idx].setCourseId(courseId);
        assignments[idx].setTitle(title);
        assignments[idx].setDescription(description);
        assignments[idx].setDueDate(dueDate);
        return true;
    }

    bool deleteAssignment(int assignmentId) {
        int idx = findAssignmentIndex(assignmentId);
        if (idx == -1) return false;
        for (int i = idx; i < assignmentCount - 1; i++) assignments[i] = assignments[i + 1];
        assignmentCount--;
        return true;
    }
};

#endif // SEMESTER_H
