using Lib;

namespace App.XTests;

public class CalculatorTests
{
    [Fact]
    public void Adds() => Assert.Equal(3, Calculator.Add(1, 2));

    [Fact]
    public void FailsOnPurpose() => Assert.Equal(5, Calculator.Add(2, 2));

    [Fact(Skip = "not yet")]
    public void Skipped() { }

    [Theory]
    [InlineData(4, 2, 2)]
    [InlineData(9, 3, 3)]
    public void Divides(int a, int b, int expected) => Assert.Equal(expected, Calculator.Divide(a, b));
}
