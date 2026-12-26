package main

import (
	"fmt"
	"os"
)

// main is upgraded to launch the embedded Wails desktop shell in Task 4 once frontend/dist exists.
func main() {
	if len(os.Args) > 1 && os.Args[1] == "--version" {
		fmt.Println("oas-guardian v0.1.0-dev")
		return
	}
	fmt.Println("OAS Guardian bootstrap initialized")
}
