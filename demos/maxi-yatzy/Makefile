CXX ?= c++
CXXFLAGS = -std=c++20 -O3 -march=native -Wall -Wextra -Wpedantic -pthread

.PHONY: all test clean
all: build/maxi-yatzy build/hint-quality build/maxi-stats

build/maxi-yatzy: src/main.cpp src/solver.hpp src/rules.hpp src/table.hpp src/dice.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) src/main.cpp -o $@

build/hint-quality: src/hint_quality.cpp src/compact.hpp src/solver.hpp src/rules.hpp src/table.hpp src/dice.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) -ffp-contract=off src/hint_quality.cpp -o $@ -lz

build/maxi-stats: src/stats.cpp src/solver.hpp src/rules.hpp src/table.hpp src/dice.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) src/stats.cpp -o $@

build/solver-tests: tests/solver_tests.cpp tests/reference.hpp src/solver.hpp src/rules.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) tests/solver_tests.cpp -o $@

build/dice-tests: tests/dice_tests.cpp src/dice.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) tests/dice_tests.cpp -o $@

test: build/maxi-yatzy build/solver-tests build/dice-tests
	./build/dice-tests
	./build/dice-tests fixture > build/dice-streams.json
	cmp build/dice-streams.json tests/fixtures/dice-streams.json
	./build/solver-tests
	./build/maxi-yatzy scores > build/scores.json
	cmp build/scores.json tests/fixtures/scores.json

clean:
	rm -rf build
