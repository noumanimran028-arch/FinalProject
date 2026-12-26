#include "AdminRoutes.h"
#include "AssignmentRoutes.h"
#include "Database.h"
#include "Department.h"
#include "Persistence.h"
#include "PortalRoutes.h"
#include "ServerAuthHelpers.h"
#include "httplib.h"
#include <iostream>
#include <memory>
#include <cstdlib>
using namespace std;

int main() {
  Database db("school.db");
  Persistence::ensureCompatibilityTables(db);

  auto managerPtr = make_unique<DepartmentManager>();
  DepartmentManager &manager = *managerPtr;
  manager.setDatabase(&db);
  manager.loadFromDatabase();

  Admin admin(1, "Nouman", manager, "LXowFz02xvYDMnbP8mMKUgcKeKw1");

  httplib::Server server;

  server.set_pre_routing_handler(
      [](const httplib::Request &req,
         httplib::Response &res) -> httplib::Server::HandlerResponse {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods",
                       "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers",
                       "Content-Type, X-Admin-UID, X-User-UID");
        if (req.method == "OPTIONS") {
          res.status = 204;
          return httplib::Server::HandlerResponse::Handled;
        }
        return httplib::Server::HandlerResponse::Unhandled;
      });

  registerAdminRoutes(server, admin);
  registerPortalRoutes(server, manager);
  registerAssignmentRoutes(server, admin, manager);

  const char *portEnv = std::getenv("PORT");
  int port = portEnv ? std::stoi(portEnv) : 8080;
  cout << "NexoraLMS server running on port " << port << "\n";
  server.listen("0.0.0.0", port);

  return 0;
}
