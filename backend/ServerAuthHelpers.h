#ifndef SERVER_AUTH_HELPERS_H
#define SERVER_AUTH_HELPERS_H

#include <string>
#include <cctype>
#include "httplib.h"
#include <nlohmann/json.hpp>
#include "Department.h"

using namespace std;
using json = nlohmann::json;

inline json errorResponse(const string& message) {
    return {{"success", false}, {"message", message}};
}

inline string normalizeEntryType(const string& raw) {
    string lower = raw;
    for (char& c : lower) c = static_cast<char>(tolower(static_cast<unsigned char>(c)));
    return (lower == "note" || lower == "notes") ? "note" : "assignment";
}

inline string getUserUid(const httplib::Request& req, const json* body = nullptr) {
    if (body && body->contains("uid") && (*body)["uid"].is_string()) {
        string uid = (*body)["uid"].get<string>();
        if (!uid.empty()) return uid;
    }
    if (req.has_header("X-User-UID")) return req.get_header_value("X-User-UID");
    return req.get_param_value("uid");
}

inline bool isAdmin(const httplib::Request& req, const Admin& admin) {
    return req.has_header("X-Admin-UID") && req.get_header_value("X-Admin-UID") == admin.getFirebaseUid();
}

inline bool isTeacherInSemester(const Semester& sem, const string& uid) {
    if (uid.empty()) return false;
    for (int k = 0; k < sem.getTeacherCount(); k++) {
        if (sem.getTeacherAt(k).getFirebaseUid() == uid) return true;
    }
    return false;
}

inline bool isTeacherAllowedForDeptSem(const DepartmentManager& manager, const string& uid, int departmentId, int semesterId) {
    if (uid.empty() || departmentId <= 0 || semesterId <= 0) return false;
    int dIdx = manager.findDepartmentIndex(departmentId);
    if (dIdx == -1) return false;
    const Department& dept = manager.getDepartmentAt(dIdx);
    int sIdx = dept.findSemesterIndex(semesterId);
    return sIdx != -1 && isTeacherInSemester(dept.getSemesterAt(sIdx), uid);
}

inline bool isAuthorizedStaffOrAdmin(const httplib::Request& req, const Admin& admin, const DepartmentManager& manager) {
    if (isAdmin(req, admin)) return true;
    string uid = getUserUid(req);
    if (uid.empty()) return false;
    int dId = 0, sId = 0, tId = 0;
    string dName, sName, tName;
    return manager.findTeacherByUid(uid, dId, dName, sId, sName, tId, tName);
}

inline bool parseIntParam(const httplib::Request& req, const string& key, int& out) {
    if (!req.has_param(key) || req.get_param_value(key).empty()) { out = 0; return true; }
    try { out = stoi(req.get_param_value(key)); return true; } catch (...) { return false; }
}

inline void sendJson(httplib::Response& res, const json& data, int status = 200) {
    res.status = status;
    res.set_content(data.dump(), "application/json");
}

#endif // SERVER_AUTH_HELPERS_H
