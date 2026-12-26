#ifndef ENTITY_H
#define ENTITY_H

#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

class Entity {
protected:
    int id = 0;
    string name;

public:
    Entity() = default;
    Entity(int id, string name) : id(id), name(move(name)) {}
    virtual ~Entity() = default;

    int getId() const { return id; }
    const string& getName() const { return name; }

    virtual void setName(const string& newName) = 0;
    virtual void setId(int newId) = 0;
    virtual void show() const = 0;
};

#endif // ENTITY_H
