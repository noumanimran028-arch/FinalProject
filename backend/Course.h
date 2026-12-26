#ifndef COURSE_H
#define COURSE_H

#include "Entity.h"

class Course : public Entity {
private:
    int assignedTeacherId = 0;
    std::string assignedTeacherName;

public:
    Course() = default;
    Course(int id, std::string name) : Entity(id, std::move(name)) {}

    int getCourseId() const { return getId(); }
    const std::string& getCourseName() const { return getName(); }

    void setName(const std::string& newName) override {
        if (!newName.empty()) name = newName;
    }

    void setId(int newId) override {
        if (newId > 0) id = newId;
    }

    void show() const override {
        std::cout << "Course ID: " << id << "\nCourse Name: " << name << "\n";
        if (!assignedTeacherName.empty()) {
            std::cout << "Assigned Teacher: " << assignedTeacherName
                      << " (ID: " << assignedTeacherId << ")\n";
        }
    }

    int getAssignedTeacherId() const { return assignedTeacherId; }
    const std::string& getAssignedTeacherName() const { return assignedTeacherName; }

    void assignTeacher(int teacherId, const std::string& teacherName) {
        assignedTeacherId = teacherId;
        assignedTeacherName = teacherName;
    }

    void clearAssignedTeacher() {
        assignedTeacherId = 0;
        assignedTeacherName.clear();
    }
};

#endif // COURSE_H
