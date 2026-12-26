#ifndef ADMIN_H
#define ADMIN_H

#include "DepartmentManager.h"

class Admin : public Entity {
private:
    DepartmentManager& departmentManager;
    string firebaseUid;

public:
    Admin(DepartmentManager& manager) : departmentManager(manager) {}
    Admin(int id, string name, DepartmentManager& manager, string uid = "")
        : Entity(id, move(name)), departmentManager(manager), firebaseUid(move(uid)) {}

    int getAdminId() const { return getId(); }
    const string& getAdminName() const { return getName(); }
    int getDepartmentCount() const { return departmentManager.getDepartmentCount(); }
    const string& getFirebaseUid() const { return firebaseUid; }

    void setName(const string& newName) override { if (!newName.empty()) name = newName; }
    void setId(int newId) override { if (newId > 0) id = newId; }

    const Department& getDepartmentAt(int index) const { return departmentManager.getDepartmentAt(index); }
    int findDepartmentIndex(int id) const { return departmentManager.findDepartmentIndex(id); }

    bool addDepartment(int id, const string& name) { return departmentManager.addDepartment(id, name); }
    bool addCourse(int d, int s, int c, const string& n) { return departmentManager.addCourse(d, s, c, n); }
    bool updateCourse(int id, int d, int s, int nId, const string& n) { return departmentManager.updateCourse(id, d, s, nId, n); }
    bool deleteCourse(int id, int d, int s) { return departmentManager.deleteCourse(id, d, s); }
    bool addTeacher(int d, int s, int t, const string& n, const string& uid = "") { return departmentManager.addTeacher(d, s, t, n, uid); }
    bool updateTeacher(int id, int d, int s, int nId, const string& n, const string& uid) { return departmentManager.updateTeacher(id, d, s, nId, n, uid); }
    bool deleteTeacher(int id, int d, int s) { return departmentManager.deleteTeacher(id, d, s); }
    bool addStudent(int d, int s, int st, const string& n, const string& r = "Student", const string& uid = "") { return departmentManager.addStudent(d, s, st, n, r, uid); }
    bool updateStudent(int id, int d, int s, int nId, const string& n, const string& r, const string& uid) { return departmentManager.updateStudent(id, d, s, nId, n, r, uid); }
    bool deleteStudent(int id, int d, int s) { return departmentManager.deleteStudent(id, d, s); }
    bool assignTeacherToCourse(int d, int s, int c, int t, const string& n) { return departmentManager.assignTeacherToCourse(d, s, c, t, n); }

    void show() const override {
        if (id != 0 || !name.empty()) cout << "Admin ID: " << id << " | Admin Name: " << name << "\n";
        for (int i = 0; i < departmentManager.getDepartmentCount(); i++) departmentManager.getDepartmentAt(i).show();
    }

    int getSemesterTotalSeats(int dIdx, int sIdx) const { return departmentManager.getDepartmentAt(dIdx).getSemesterAt(sIdx).getTotalSeats(); }
    int getSemesterAdmittedStudents(int dIdx, int sIdx) const { return departmentManager.getDepartmentAt(dIdx).getSemesterAt(sIdx).getStudentCount(); }
    int getSemesterRemainingSeats(int dIdx, int sIdx) const { return departmentManager.getDepartmentAt(dIdx).getSemesterAt(sIdx).getRemainingSeats(); }
};

#endif // ADMIN_H
