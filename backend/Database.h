#pragma once
#include <sqlite3.h>
#include <stdexcept>
#include <string>

class Database {
public:
    explicit Database(const std::string& path) {
        if (sqlite3_open(path.c_str(), &db_) != SQLITE_OK) {
            std::string err = db_ ? sqlite3_errmsg(db_) : "open failed";
            if (db_) sqlite3_close(db_);
            throw std::runtime_error("SQLite open error: " + err);
        }
        exec("PRAGMA foreign_keys = ON;");
        exec("PRAGMA journal_mode = WAL;");
    }

    ~Database() {
        if (db_) sqlite3_close(db_);
    }

    Database(const Database&) = delete;
    Database& operator=(const Database&) = delete;

    sqlite3* handle() const { return db_; }

    void exec(const std::string& sql) {
        char* err = nullptr;
        if (sqlite3_exec(db_, sql.c_str(), nullptr, nullptr, &err) != SQLITE_OK) {
            std::string msg = err ? err : "unknown sql error";
            sqlite3_free(err);
            throw std::runtime_error("SQLite exec error: " + msg);
        }
    }

private:
    sqlite3* db_ = nullptr;
};
