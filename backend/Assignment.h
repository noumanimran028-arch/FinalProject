#ifndef ASSIGNMENT_H
#define ASSIGNMENT_H

#include <string>
#include <stdexcept>
using namespace std;

class Submission {
private:
    int studentId = 0;
    string studentName;
    string studentUid;
    string solutionText;

public:
    Submission() = default;
    Submission(int studentId, string studentName, string studentUid, string solutionText)
        : studentId(studentId),
          studentName(move(studentName)),
          studentUid(move(studentUid)),
          solutionText(move(solutionText)) {}

    int getStudentId() const { return studentId; }
    const string& getStudentName() const { return studentName; }
    const string& getStudentUid() const { return studentUid; }
    const string& getSolutionText() const { return solutionText; }
    void setSolutionText(const string& text) { solutionText = text; }
};

class Assignment {
private:
    int id = 0;
    string title;
    string description;
    string dueDate;
    int courseId = 0;
    int teacherId = 0;
    string teacherName;
    Submission submissions[100];
    int submissionCount = 0;
    string notesText;
    string entryType = "assignment";

public:
    Assignment() = default;

    Assignment(int id, string title, string description, string dueDate,
               int courseId, int teacherId, string teacherName,
               string entryType = "assignment", string notesText = "")
        : id(id),
          title(move(title)),
          description(move(description)),
          dueDate(move(dueDate)),
          courseId(courseId),
          teacherId(teacherId),
          teacherName(move(teacherName)),
          notesText(move(notesText)) {
        setEntryType(entryType);
    }

    int getAssignmentId() const { return id; }
    const string& getTitle() const { return title; }
    const string& getDescription() const { return description; }
    const string& getDueDate() const { return dueDate; }
    int getCourseId() const { return courseId; }
    int getTeacherId() const { return teacherId; }
    const string& getTeacherName() const { return teacherName; }
    int getSubmissionCount() const { return submissionCount; }

    const Submission& getSubmissionAt(int index) const {
        if (index < 0 || index >= submissionCount) {
            throw out_of_range("Invalid submission index");
        }
        return submissions[index];
    }

    void upsertSubmission(int studentId, const string& studentName,
                          const string& studentUid, const string& solutionText) {
        for (int i = 0; i < submissionCount; i++) {
            if ((!studentUid.empty() && submissions[i].getStudentUid() == studentUid) ||
                submissions[i].getStudentId() == studentId) {
                submissions[i].setSolutionText(solutionText);
                return;
            }
        }
        if (submissionCount < 100) {
            submissions[submissionCount++] = Submission(studentId, studentName, studentUid, solutionText);
        }
    }

    void setTitle(const string& newTitle) {
        if (!newTitle.empty()) title = newTitle;
    }
    void setDescription(const string& newDesc) { description = newDesc; }
    void setDueDate(const string& newDueDate) { dueDate = newDueDate; }
    void setCourseId(int newCourseId) {
        if (newCourseId > 0) courseId = newCourseId;
    }

    const string& getNotesText() const { return notesText; }
    void setNotesText(const string& text) { notesText = text; }

    string getEntryType() const {
        return (entryType == "note" || entryType == "notes") ? "note" : "assignment";
    }
    void setEntryType(const string& type) {
        entryType = (type == "note" || type == "notes") ? "note" : "assignment";
    }
    bool isNote() const { return getEntryType() == "note"; }
};

#endif // ASSIGNMENT_H
