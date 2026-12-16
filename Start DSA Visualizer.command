#!/bin/bash
# Double-click to start the local helper and open the app (needs Node.js; C++ needs clang/g++, Java needs a JDK).
cd "$(dirname "$0")" || exit 1
( sleep 2; open "http://127.0.0.1:7878" ) &
exec node helper/server.js
