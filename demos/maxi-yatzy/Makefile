CXX ?= c++
CXXFLAGS = -std=c++20 -O3 -march=native -Wall -Wextra -Wpedantic -pthread

.PHONY: all test clean
all: build/maxi-yatzy

build/maxi-yatzy: src/main.cpp src/solver.hpp src/rules.hpp src/table.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) src/main.cpp -o $@

build/solver-tests: tests/solver_tests.cpp tests/reference.hpp src/solver.hpp src/rules.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) tests/solver_tests.cpp -o $@

test: build/maxi-yatzy build/solver-tests
	./build/solver-tests
	./build/maxi-yatzy scores > build/scores.json
	cmp build/scores.json tests/fixtures/scores.json

clean:
	rm -rf build
