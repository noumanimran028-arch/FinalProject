#ifndef PEOPLE_H
#define PEOPLE_H

#include "Entity.h"

class Student : public Entity {
private:
    string role = "Student";
    string firebaseUid;

public:
    Student() = default;

    Student(int id, string name, string role = "Student", string uid = "")
        : Entity(id, move(name)), firebaseUid(move(uid)) {
        this->role = role.empty() ? "Student" : move(role);
    }

    int getStudentId() const { return getId(); }
    const string& getStudentName() const { return getName(); }
    const string& getRole() const { return role; }
    const string& getFirebaseUid() const { return firebaseUid; }

    void setName(const string& newName) override {
        if (!newName.empty()) name = newName;
    }
    void setId(int newId) override {
        if (newId > 0) id = newId;
    }
    void setRole(const string& newRole) {
        role = newRole.empty() ? "Student" : newRole;
    }
    void setFirebaseUid(const string& uid) { firebaseUid = uid; }

    void show() const override {
        cout << "Student ID: " << id << " | Role: " << role << " | Name: " << name;
        if (!firebaseUid.empty()) cout << " | UID: " << firebaseUid;
        cout << "\n";
    }
};

class Teacher : public Entity {
private:
    string firebaseUid;

public:
    Teacher() = default;
    Teacher(int id, string name, string uid = "")
        : Entity(id, move(name)), firebaseUid(move(uid)) {}

    int getTeacherId() const { return getId(); }
    const string& getTeacherName() const { return getName(); }
    const string& getFirebaseUid() const { return firebaseUid; }

    void setName(const string& newName) override {
        if (!newName.empty()) name = newName;
    }
    void setId(int newId) override {
        if (newId > 0) id = newId;
    }
    void setFirebaseUid(const string& uid) { firebaseUid = uid; }

    void show() const override {
        cout << "Teacher ID: " << id << " | Name: " << name;
        if (!firebaseUid.empty()) cout << " | UID: " << firebaseUid;
        cout << "\n";
    }
};

#endif // PEOPLE_H
